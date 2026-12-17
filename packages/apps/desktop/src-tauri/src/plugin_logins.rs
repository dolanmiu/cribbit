//! The plugin sign-ins this computer keeps, shared with the terminal.
//!
//! `cribbit plugins sign-in` keeps each plugin's tokens in
//! `plugin-logins.json` beside the terminal's other files, readable only by
//! the person. The window reads the same file, so a plugin signed in to from
//! a terminal works for the desktop app's agents too, and writes it back when
//! it refreshes a plugin's tokens. Tokens are to the person's accounts
//! elsewhere, so they stay in this file and never go to the crib.

use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use crate::agents::login_environment;
use crate::checkouts::{config_dir, create_private};

/// The file the sign-ins are kept in, under the terminal's own folder.
fn logins_file() -> Result<PathBuf, String> {
    config_dir(login_environment())
        .map(|config| config.join("plugin-logins.json"))
        .ok_or_else(|| "There's no home folder for plugin sign-ins.".into())
}

/// Every plugin sign-in kept here, as the terminal writes them, or nothing yet.
#[tauri::command]
pub async fn read_plugin_logins() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        read_from(&logins_file()?).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Keeps `logins` as every plugin sign-in, in place of what was there.
#[tauri::command]
pub async fn write_plugin_logins(logins: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        write_to(&logins_file()?, &logins).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

fn read_from(path: &Path) -> io::Result<Option<String>> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

/// Writes a new file, for the owner alone, that then takes the old one's
/// place, as the terminal does, so a terminal reading it meanwhile reads
/// one whole file or the other.
fn write_to(path: &Path, logins: &str) -> io::Result<()> {
    let dir = path.parent().unwrap_or(Path::new("."));
    let next = path.with_extension(format!("json.{}.tmp", std::process::id()));

    // One left by a write that never finished is of no use to anyone.
    let _ = fs::remove_file(&next);
    let mut file = create_private(dir, &next)?;

    file.write_all(logins.as_bytes())?;
    file.sync_all()?;
    fs::rename(&next, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_sign_ins_privately_in_place_of_the_last() {
        let dir = std::env::temp_dir().join(format!("cribbit-logins-{}", std::process::id()));
        let path = dir.join("config").join("plugin-logins.json");

        assert_eq!(read_from(&path).unwrap(), None);

        write_to(&path, r#"{"https://mcp.example.com":{}}"#).unwrap();
        write_to(&path, r#"{"https://mcp.example.com":{"savedAtMs":1}}"#).unwrap();

        assert_eq!(
            read_from(&path).unwrap().as_deref(),
            Some(r#"{"https://mcp.example.com":{"savedAtMs":1}}"#)
        );

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;

            let mode = fs::metadata(&path).unwrap().permissions().mode();

            assert_eq!(mode & 0o777, 0o600);
        }

        // Nothing is left behind but the file itself.
        assert_eq!(fs::read_dir(path.parent().unwrap()).unwrap().count(), 1);
        let _ = fs::remove_dir_all(&dir);
    }
}
