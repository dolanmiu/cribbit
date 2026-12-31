//! What this computer's agents have cost, written down beside the terminal's.
//!
//! Every runner on the computer adds a line for each call of an agent to the
//! month's file in the terminal's `spending` folder, readable only by the
//! person. The window works out what each line says; this side only adds it
//! to the end of the file in one write, so the terminals and this app can
//! all write at once, and reads a month back.

use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use crate::agents::login_environment;
use crate::checkouts::config_dir;

/// Whether `month` reads as one, such as `2026-12`, and so names a file in the folder and no other.
fn is_month(month: &str) -> bool {
    let bytes = month.as_bytes();

    bytes.len() == 7
        && bytes[4] == b'-'
        && bytes[..4].iter().all(u8::is_ascii_digit)
        && matches!(
            &month[5..],
            "01" | "02" | "03" | "04" | "05" | "06" | "07" | "08" | "09" | "10" | "11" | "12"
        )
}

fn file_of(folder: &Path, month: &str) -> io::Result<PathBuf> {
    if !is_month(month) {
        return Err(io::Error::other("That isn't a month."));
    }

    Ok(folder.join(format!("{month}.jsonl")))
}

/// Adds `line` to the end of the month's file, made for its owner alone.
fn append(folder: &Path, month: &str, line: &str) -> io::Result<()> {
    let path = file_of(folder, month)?;

    if line.contains('\n') {
        return Err(io::Error::other("A call is written on one line."));
    }

    let mut making = fs::DirBuilder::new();
    let mut opening = fs::OpenOptions::new();

    making.recursive(true);
    opening.append(true).create(true);

    #[cfg(unix)]
    {
        use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};

        making.mode(0o700);
        opening.mode(0o600);
    }

    making.create(folder)?;
    opening
        .open(path)?
        .write_all(format!("{line}\n").as_bytes())
}

fn read(folder: &Path, month: &str) -> io::Result<Option<String>> {
    match fs::read_to_string(file_of(folder, month)?) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce(PathBuf) -> io::Result<T> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let config = config_dir(login_environment())
            .ok_or("There's no home folder to write down what agents cost in.")?;

        work(config.join("spending")).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Writes down one call of an agent, in the month it ended.
#[tauri::command]
pub async fn add_spending(month: String, line: String) -> Result<(), String> {
    blocking(move |folder| append(&folder, &month, &line)).await
}

/// Every call written down in `month`, a line to each, or nothing yet.
#[tauri::command]
pub async fn read_spending(month: String) -> Result<Option<String>, String> {
    blocking(move |folder| read(&folder, &month)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adds_each_call_to_the_end_of_its_month_for_the_owner_alone() {
        let dir = std::env::temp_dir().join(format!("punktown-spending-{}", std::process::id()));
        let folder = dir.join("spending");
        let _ = fs::remove_dir_all(&dir);

        assert_eq!(read(&folder, "2026-12").unwrap(), None);

        append(&folder, "2026-12", r#"{"atMs":1}"#).unwrap();
        append(&folder, "2026-12", r#"{"atMs":2}"#).unwrap();
        append(&folder, "2027-01", r#"{"atMs":3}"#).unwrap();

        assert_eq!(
            read(&folder, "2026-12").unwrap().as_deref(),
            Some("{\"atMs\":1}\n{\"atMs\":2}\n")
        );

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;

            let mode = |path: &Path| fs::metadata(path).unwrap().permissions().mode() & 0o777;

            assert_eq!(mode(&folder), 0o700);
            assert_eq!(mode(&folder.join("2026-12.jsonl")), 0o600);
        }

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn writes_only_a_line_in_a_month_of_its_own_folder() {
        let folder = std::env::temp_dir().join("punktown-spending-never-made");

        for month in ["../agents", "2026-13", "2026-1", "2026/12", "", "é26-12"] {
            assert!(append(&folder, month, "{}").is_err());
            assert!(read(&folder, month).is_err());
        }

        assert!(append(&folder, "2026-12", "{}\n{}").is_err());
        assert!(!folder.exists());
    }
}
