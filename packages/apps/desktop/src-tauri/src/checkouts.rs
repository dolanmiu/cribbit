//! The checkouts on this computer that the desktop app runs critters for.
//!
//! A checkout's critter is known by a hash of this computer's id and the
//! checkout's top folder. The terminal keeps that id in a file, and this app
//! reads the same one, so a checkout has one critter whichever of the two runs
//! it. The window works the hash out; this side finds the id and the folder.

use std::collections::HashMap;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use tauri::WebviewWindow;
use tauri_plugin_dialog::DialogExt;

use crate::agents::login_environment;

/// Where the terminal keeps its files, worked out the way it does: its own
/// setting, then the platform's place for a person's settings.
pub(crate) fn config_dir(environment: &HashMap<String, String>) -> Option<PathBuf> {
    let named = |name: &str| environment.get(name).map(PathBuf::from);

    if let Some(dir) = named("PUNKTOWN_CONFIG_DIR") {
        return Some(dir);
    }

    if cfg!(windows) {
        if let Some(app_data) = named("APPDATA") {
            return Some(app_data.join("punktown"));
        }
    }

    named("XDG_CONFIG_HOME")
        .or_else(|| {
            named("HOME")
                .or_else(|| named("USERPROFILE"))
                .map(|home| home.join(".config"))
        })
        .map(|base| base.join("punktown"))
}

/// A random (version 4) UUID, written as the terminal writes one.
pub(crate) fn new_id() -> Result<String, getrandom::Error> {
    let mut bytes = [0u8; 16];

    getrandom::fill(&mut bytes)?;
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    let hex: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();

    Ok(format!(
        "{}-{}-{}-{}-{}",
        &hex[..8],
        &hex[8..12],
        &hex[12..16],
        &hex[16..20],
        &hex[20..]
    ))
}

/// Makes `dir` and the file at `path` for its owner alone, as the terminal does.
pub(crate) fn create_private(dir: &Path, path: &Path) -> io::Result<fs::File> {
    let mut folder = fs::DirBuilder::new();
    let mut file = fs::OpenOptions::new();

    folder.recursive(true);
    file.write(true).create_new(true);

    #[cfg(unix)]
    {
        use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};

        folder.mode(0o700);
        file.mode(0o600);
    }

    folder.create(dir)?;
    file.open(path)
}

/// Writes a new file, for its owner alone, that then takes the old one's
/// place, as the terminal does, so a terminal reading it meanwhile reads one
/// whole file or the other.
pub(crate) fn write_private(path: &Path, text: &str) -> io::Result<()> {
    let dir = path.parent().unwrap_or(Path::new("."));
    let next = path.with_extension(format!("json.{}.tmp", std::process::id()));

    // One left by a write that never finished is of no use to anyone.
    let _ = fs::remove_file(&next);
    let mut file = create_private(dir, &next)?;

    file.write_all(text.as_bytes())?;
    file.sync_all()?;
    fs::rename(&next, path)
}

/// This computer's id, kept in `dir`: the terminal's, or one made now and
/// kept for it. Two starting at once both keep whichever was written first.
fn machine_id(dir: &Path) -> io::Result<String> {
    let path = dir.join("machine-id");

    if let Ok(id) = fs::read_to_string(&path) {
        return Ok(id.trim().to_owned());
    }

    match create_private(dir, &path) {
        Ok(mut file) => file.write_all(
            new_id()
                .map_err(|error| io::Error::other(error.to_string()))?
                .as_bytes(),
        )?,
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
        Err(error) => return Err(error),
    }

    Ok(fs::read_to_string(&path)?.trim().to_owned())
}

/// `path` as Node's `realpath` gives it. On Windows, Rust gives the long
/// form (`\\?\C:\…`), which would give the folder another hash.
fn plain(path: PathBuf) -> PathBuf {
    let Some(text) = path.to_str() else {
        return path;
    };

    if let Some(share) = text.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{share}"));
    }

    text.strip_prefix(r"\\?\")
        .map_or(path.clone(), PathBuf::from)
}

/// The top of the git checkout holding `folder`, or `folder` itself outside
/// one, with every link followed, as the terminal finds it from where it runs.
fn checkout_root(folder: &Path) -> io::Result<PathBuf> {
    let folder = plain(fs::canonicalize(folder)?);
    let root = folder
        .ancestors()
        .find(|at| at.join(".git").exists())
        .map(Path::to_path_buf);

    Ok(root.unwrap_or(folder))
}

/// The empty folder under `config` that agents chat from, made if it isn't
/// there, the same one the terminal's agents chat from.
fn chat_folder_in(config: &Path) -> io::Result<PathBuf> {
    let folder = config.join("chat");

    fs::create_dir_all(&folder)?;
    Ok(folder)
}

/// The folder this computer's critters' agents chat from, so a chat on the
/// bench has nothing in reach to look at.
#[tauri::command]
pub async fn chat_folder() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let config =
            config_dir(login_environment()).ok_or("There's no home folder to chat from.")?;

        chat_folder_in(&config)
            .map(|folder| folder.to_string_lossy().into_owned())
            .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Where the worktrees of the checkout whose critter is `home` go, beside
/// the terminal's own for it, so either runner carries on a task the other
/// left in one.
fn worktrees_folder_in(config: &Path, home: &str) -> Result<PathBuf, String> {
    // A critter's home is a hash, so it never names a folder elsewhere.
    if home.is_empty() || !home.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
        return Err("That isn't a checkout's critter.".into());
    }

    Ok(config.join("worktrees").join(home))
}

/// The folder the worktrees of the checkout whose critter is `home` go in.
#[tauri::command]
pub async fn worktrees_folder(home: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let config =
            config_dir(login_environment()).ok_or("There's no home folder for worktrees.")?;

        worktrees_folder_in(&config, &home).map(|folder| folder.to_string_lossy().into_owned())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// This computer's id, which a checkout's critter is known by along with its folder.
#[tauri::command]
pub async fn this_machine() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let dir = config_dir(login_environment())
            .ok_or("There's no home folder to keep this computer's id in.")?;

        machine_id(&dir).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Asks the person for a checkout, and gives its top folder, or nothing if
/// they think better of it. Choosing a folder inside one finds the checkout.
#[tauri::command]
pub async fn choose_checkout(window: WebviewWindow) -> Result<Option<String>, String> {
    let chosen = tauri::async_runtime::spawn_blocking(move || {
        window
            .dialog()
            .file()
            .set_title("Choose a checkout for a critter to live in")
            .set_parent(&window)
            .blocking_pick_folder()
    })
    .await
    .map_err(|error| error.to_string())?;
    let Some(chosen) = chosen else {
        return Ok(None);
    };
    let folder = chosen.into_path().map_err(|error| error.to_string())?;
    let root = checkout_root(&folder).map_err(|error| error.to_string())?;

    Ok(Some(root.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder of its own under the system's temporary one, gone afterwards.
    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let path = std::env::temp_dir().join(format!("punktown-{name}-{}", new_id().unwrap()));

            fs::create_dir_all(&path).unwrap();

            Self(fs::canonicalize(path).unwrap())
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn environment(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs
            .iter()
            .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
            .collect()
    }

    #[test]
    fn keeps_its_files_where_the_terminal_keeps_its_own() {
        let home = environment(&[("HOME", "/home/sam")]);
        let xdg = environment(&[("HOME", "/home/sam"), ("XDG_CONFIG_HOME", "/cfg")]);
        let named = environment(&[("HOME", "/home/sam"), ("PUNKTOWN_CONFIG_DIR", "/scratch")]);

        assert_eq!(
            config_dir(&home),
            Some(PathBuf::from("/home/sam/.config/punktown"))
        );
        assert_eq!(config_dir(&xdg), Some(PathBuf::from("/cfg/punktown")));
        assert_eq!(config_dir(&named), Some(PathBuf::from("/scratch")));
        assert_eq!(config_dir(&HashMap::new()), None);
    }

    #[test]
    fn chats_from_an_empty_folder_of_its_own_beside_the_terminals_files() {
        let scratch = Scratch::new("chat");
        let folder = chat_folder_in(&scratch.0.join("config")).unwrap();

        assert_eq!(folder, scratch.0.join("config").join("chat"));
        assert!(folder.is_dir());
        assert_eq!(chat_folder_in(&scratch.0.join("config")).unwrap(), folder);
    }

    #[test]
    fn keeps_worktrees_where_the_terminal_keeps_them_and_nowhere_else() {
        let config = Path::new("/home/sam/.config/punktown");

        assert_eq!(
            worktrees_folder_in(config, "3fa2c1"),
            Ok(config.join("worktrees").join("3fa2c1"))
        );
        assert!(worktrees_folder_in(config, "../elsewhere").is_err());
        assert!(worktrees_folder_in(config, "").is_err());
    }

    #[test]
    fn reads_the_terminals_id_rather_than_making_another() {
        let scratch = Scratch::new("machine");

        fs::write(scratch.0.join("machine-id"), "the-terminals-id\n").unwrap();

        assert_eq!(machine_id(&scratch.0).unwrap(), "the-terminals-id");
    }

    #[test]
    fn makes_this_computers_id_once_privately_and_keeps_it() {
        let scratch = Scratch::new("machine");
        let config = scratch.0.join("config");
        let id = machine_id(&config).unwrap();

        assert_eq!(id.len(), 36);
        assert_eq!(id.as_bytes()[14], b'4');
        assert_eq!(machine_id(&config).unwrap(), id);

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;

            let mode = fs::metadata(config.join("machine-id"))
                .unwrap()
                .permissions()
                .mode();

            assert_eq!(mode & 0o777, 0o600);
        }
    }

    #[test]
    fn finds_the_checkout_from_a_folder_inside_it() {
        let scratch = Scratch::new("checkout");
        let deep = scratch.0.join("src").join("deep");

        fs::create_dir_all(scratch.0.join(".git")).unwrap();
        fs::create_dir_all(&deep).unwrap();

        assert_eq!(checkout_root(&deep).unwrap(), scratch.0);
        assert_eq!(checkout_root(&scratch.0).unwrap(), scratch.0);
    }

    #[test]
    fn takes_a_folder_outside_any_checkout_as_it_is() {
        let scratch = Scratch::new("loose");

        assert_eq!(checkout_root(&scratch.0).unwrap(), scratch.0);
    }

    #[test]
    fn writes_windows_paths_as_node_does() {
        assert_eq!(
            plain(PathBuf::from(r"\\?\C:\Users\sam\burrow")),
            PathBuf::from(r"C:\Users\sam\burrow")
        );
        assert_eq!(
            plain(PathBuf::from(r"\\?\UNC\server\share\burrow")),
            PathBuf::from(r"\\server\share\burrow")
        );
        assert_eq!(
            plain(PathBuf::from("/home/sam/burrow")),
            PathBuf::from("/home/sam/burrow")
        );
    }
}
