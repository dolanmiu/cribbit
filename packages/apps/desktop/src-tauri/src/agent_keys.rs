//! The API keys added on this computer, shared with the terminal.
//!
//! `punktown keys` keeps them in `agent-keys.json` beside the terminal's other
//! files, readable only by the person, in the order they're used in. The
//! window lists them, orders them and sets their quotas, but it's never told
//! the keys themselves: it names the one an agent is to use, and this side
//! puts it in the agent's environment as it starts, as the terminal does.

use std::collections::HashMap;
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

use serde::Deserialize;
use serde_json::{json, Map, Value};

use crate::agents::login_environment;
use crate::checkouts::{config_dir, write_private};

const UNREADABLE: &str = "This computer's list of API keys can't be read.";

/// The key an agent is to use, and how it takes one, as `KeyUse` in the window.
#[derive(Clone, Debug, Deserialize)]
pub struct KeyUse {
    id: String,
    /// The environment variable the key goes in.
    variable: String,
    /// Variables left out, which the agent would use ahead of the key.
    without: Vec<String>,
    /// Variables set besides, which have the agent use the key.
    sets: HashMap<String, String>,
    /// The folder of its own a key gets, for an agent that keeps how it signs in within one.
    home: Option<KeyHome>,
}

#[derive(Clone, Debug, Deserialize)]
struct KeyHome {
    variable: String,
    files: HashMap<String, String>,
}

fn keys_file(config: &Path) -> PathBuf {
    config.join("agent-keys.json")
}

fn homes_folder(config: &Path) -> PathBuf {
    config.join("agent-homes")
}

/// Whether `id` could be a key's, and so names a folder among the homes and no other.
fn is_id(id: &str) -> bool {
    !id.is_empty()
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

fn text_of<'a>(key: &'a Map<String, Value>, name: &str) -> io::Result<&'a str> {
    key.get(name)
        .and_then(Value::as_str)
        .ok_or_else(|| io::Error::other(UNREADABLE))
}

/// Every key kept, whole, or none before any was added. A file that can't be
/// read is an error, not an empty list: an agent would then sign in by
/// itself, and spend what its keys' quotas were set to save.
fn read_kept(config: &Path) -> io::Result<Vec<Map<String, Value>>> {
    let text = match fs::read_to_string(keys_file(config)) {
        Ok(text) => text,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error),
    };
    let file: Value = serde_json::from_str(&text).map_err(|_| io::Error::other(UNREADABLE))?;

    file.get("keys")
        .and_then(Value::as_array)
        .ok_or_else(|| io::Error::other(UNREADABLE))?
        .iter()
        .map(|key| {
            let key = key
                .as_object()
                .ok_or_else(|| io::Error::other(UNREADABLE))?;

            text_of(key, "id")?;
            text_of(key, "secret")?;
            Ok(key.clone())
        })
        .collect()
}

/// The keys as the window may see them, without the keys themselves.
fn list(config: &Path) -> io::Result<Vec<Value>> {
    Ok(read_kept(config)?
        .into_iter()
        .map(|mut key| {
            key.remove("secret");
            Value::Object(key)
        })
        .collect())
}

/// Takes away the folders of keys no longer kept, which may hold what they signed in with.
fn forget_homes(config: &Path, kept: &[Value]) -> io::Result<()> {
    let homes = match fs::read_dir(homes_folder(config)) {
        Ok(homes) => homes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error),
    };

    for home in homes {
        let home = home?;
        let name = home.file_name().to_string_lossy().into_owned();

        if !kept.iter().any(|key| key["id"] == json!(name)) {
            fs::remove_dir_all(home.path())?;
        }
    }

    Ok(())
}

/// Keeps `keys`, in that order, in place of the last list, each with the key
/// itself from `secrets` if it's new, or as it was kept before.
fn save(config: &Path, keys: Vec<Value>, secrets: &HashMap<String, String>) -> io::Result<()> {
    let before = read_kept(config)?;
    let kept = keys
        .into_iter()
        .map(|key| {
            let Value::Object(mut key) = key else {
                return Err(io::Error::other(UNREADABLE));
            };
            let id = text_of(&key, "id")?.to_owned();

            if !is_id(&id) {
                return Err(io::Error::other(UNREADABLE));
            }

            let secret = secrets.get(&id).cloned().or_else(|| {
                before
                    .iter()
                    .find(|kept| kept.get("id") == Some(&json!(id)))
                    .and_then(|kept| kept.get("secret")?.as_str().map(str::to_owned))
            });
            let secret = secret.ok_or_else(|| io::Error::other("There's no key to keep."))?;

            key.insert("secret".into(), Value::String(secret));
            Ok(Value::Object(key))
        })
        .collect::<io::Result<Vec<_>>>()?;
    let text = serde_json::to_string_pretty(&json!({ "keys": kept }))?;

    write_private(&keys_file(config), &format!("{text}\n"))?;
    forget_homes(config, &kept)
}

/// `environment` with `key` for the agent to use, whatever it would use ahead
/// of it left out, and a folder of the key's own where the agent needs one.
fn environment_in(
    config: &Path,
    key: &KeyUse,
    environment: &HashMap<String, String>,
) -> io::Result<HashMap<String, String>> {
    let kept = read_kept(config)?;
    let secret = kept
        .iter()
        .find(|kept| kept.get("id") == Some(&json!(key.id)))
        .map(|kept| text_of(kept, "secret"))
        .ok_or_else(|| io::Error::other("Its API key was taken away before it could start."))??;
    let mut environment = environment.clone();

    environment.retain(|name, _| !key.without.contains(name));
    environment.extend(key.sets.clone());
    environment.insert(key.variable.clone(), secret.to_owned());

    if let Some(home) = &key.home {
        if !is_id(&key.id) {
            return Err(io::Error::other(UNREADABLE));
        }

        let folder = homes_folder(config).join(&key.id);

        fs::create_dir_all(&folder)?;

        for (path, text) in &home.files {
            // Only ever inside the key's own folder.
            if !Path::new(path)
                .components()
                .all(|part| matches!(part, Component::Normal(_)))
            {
                return Err(io::Error::other("That isn't in the key's folder."));
            }

            write_private(&folder.join(path), text)?;
        }

        environment.insert(home.variable.clone(), folder.to_string_lossy().into_owned());
    }

    Ok(environment)
}

fn config() -> io::Result<PathBuf> {
    config_dir(login_environment())
        .ok_or_else(|| io::Error::other("There's no home folder to keep API keys in."))
}

/// The environment to start an agent with, as the person's own terminal
/// would give it, using `key` if it's to use one of theirs.
pub fn environment_for(key: Option<&KeyUse>) -> io::Result<HashMap<String, String>> {
    match key {
        None => Ok(login_environment().clone()),
        Some(key) => environment_in(&config()?, key, login_environment()),
    }
}

/// Every key added here, in the order they're used in, without the keys themselves.
#[tauri::command]
pub async fn list_agent_keys() -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        config()
            .and_then(|config| list(&config))
            .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Keeps `keys` in place of the last list, with `secrets` holding each new one's key by its id.
#[tauri::command]
pub async fn save_agent_keys(
    keys: Vec<Value>,
    secrets: HashMap<String, String>,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        config()
            .and_then(|config| save(&config, keys, &secrets))
            .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("punktown-keys-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            Self(dir)
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn key(id: &str, name: &str) -> Value {
        json!({ "id": id, "name": name, "agent": "claude", "quota": null })
    }

    fn secrets(all: &[(&str, &str)]) -> HashMap<String, String> {
        all.iter()
            .map(|(id, secret)| ((*id).to_owned(), (*secret).to_owned()))
            .collect()
    }

    fn uses(id: &str, home: Option<KeyHome>) -> KeyUse {
        KeyUse {
            id: id.into(),
            variable: "ANTHROPIC_API_KEY".into(),
            without: vec!["ANTHROPIC_AUTH_TOKEN".into()],
            sets: secrets(&[("DEFAULT_AUTH_REQUEST", "api-key")]),
            home,
        }
    }

    #[test]
    fn keeps_keys_privately_and_never_lists_them_whole() {
        let scratch = Scratch::new("list");

        assert!(list(&scratch.0).unwrap().is_empty());
        save(
            &scratch.0,
            vec![key("a", "Work")],
            &secrets(&[("a", "sk-a")]),
        )
        .unwrap();
        // The first keeps its key without being given it again.
        save(
            &scratch.0,
            vec![key("b", "Home"), key("a", "Work")],
            &secrets(&[("b", "sk-b")]),
        )
        .unwrap();

        assert_eq!(
            list(&scratch.0).unwrap(),
            vec![key("b", "Home"), key("a", "Work")]
        );

        let environment = environment_in(&scratch.0, &uses("a", None), &HashMap::new()).unwrap();

        assert_eq!(environment["ANTHROPIC_API_KEY"], "sk-a");
        assert!(save(&scratch.0, vec![key("c", "New")], &HashMap::new()).is_err());

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;

            let mode = fs::metadata(keys_file(&scratch.0))
                .unwrap()
                .permissions()
                .mode();

            assert_eq!(mode & 0o777, 0o600);
        }
    }

    #[test]
    fn refuses_a_list_it_cannot_read_rather_than_starting_without_a_key() {
        let scratch = Scratch::new("broken");

        fs::create_dir_all(&scratch.0).unwrap();

        for broken in ["", "{", "{}", r#"{"keys":[{"id":"a"}]}"#] {
            fs::write(keys_file(&scratch.0), broken).unwrap();
            assert!(list(&scratch.0).is_err());
            assert!(environment_in(&scratch.0, &uses("a", None), &HashMap::new()).is_err());
        }
    }

    #[test]
    fn gives_an_agent_its_key_ahead_of_any_other_way_in() {
        let scratch = Scratch::new("environment");
        let shell = secrets(&[
            ("PATH", "/bin"),
            ("ANTHROPIC_API_KEY", "sk-shell"),
            ("ANTHROPIC_AUTH_TOKEN", "token"),
        ]);
        let home = KeyHome {
            variable: "GEMINI_CLI_HOME".into(),
            files: secrets(&[(".gemini/settings.json", "{}")]),
        };

        save(
            &scratch.0,
            vec![key("a", "Work")],
            &secrets(&[("a", "sk-a")]),
        )
        .unwrap();
        let environment = environment_in(&scratch.0, &uses("a", Some(home)), &shell).unwrap();
        let folder = homes_folder(&scratch.0).join("a");

        assert_eq!(environment["PATH"], "/bin");
        assert_eq!(environment["ANTHROPIC_API_KEY"], "sk-a");
        assert!(!environment.contains_key("ANTHROPIC_AUTH_TOKEN"));
        assert_eq!(environment["DEFAULT_AUTH_REQUEST"], "api-key");
        assert_eq!(environment["GEMINI_CLI_HOME"], folder.to_string_lossy());
        assert_eq!(
            fs::read_to_string(folder.join(".gemini/settings.json")).unwrap(),
            "{}"
        );

        // Its folder may hold what it signed in with, so it goes with the key.
        save(&scratch.0, Vec::new(), &HashMap::new()).unwrap();
        assert!(!folder.exists());
        assert!(environment_in(&scratch.0, &uses("a", None), &shell).is_err());
    }

    #[test]
    fn writes_only_in_the_keys_own_folder() {
        let scratch = Scratch::new("outside");

        save(
            &scratch.0,
            vec![key("a", "Work")],
            &secrets(&[("a", "sk-a")]),
        )
        .unwrap();

        for path in ["../agent-keys.json", "/tmp/punktown-outside"] {
            let home = KeyHome {
                variable: "GEMINI_CLI_HOME".into(),
                files: secrets(&[(path, "{}")]),
            };

            assert!(environment_in(&scratch.0, &uses("a", Some(home)), &HashMap::new()).is_err());
        }

        assert!(save(
            &scratch.0,
            vec![key("../a", "Bad")],
            &secrets(&[("../a", "x")])
        )
        .is_err());
    }
}
