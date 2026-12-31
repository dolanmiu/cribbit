//! Files in a checkout and its worktrees, for the window.
//!
//! The window keeps a task's worktree as the terminal does, which reads the
//! checkout's `.punktown/worktrees.json`, copies files git ignores (such as an
//! `.env`) into each new worktree, and sees afterwards whether a copy changed
//! or git left an operation part-way through. It also keeps checkpoints of
//! a checkout around each task, and takes a task back, which removes the
//! files it made. A web view can't reach files, so it asks this side.

use std::fs;
use std::io;
use std::path::Path;

/// Runs `work` away from the window's thread, giving any error as text.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> io::Result<T> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())
}

/// Whether there's anything at `path`.
#[tauri::command]
pub async fn path_exists(path: String) -> Result<bool, String> {
    blocking(move || Ok(Path::new(&path).exists())).await
}

/// The text of the file at `path`, or nothing when there's no file there.
#[tauri::command]
pub async fn read_text(path: String) -> Result<Option<String>, String> {
    blocking(move || text_of(Path::new(&path))).await
}

/// Copies the file or folder at `from` to `to`, leaving anything already there.
#[tauri::command]
pub async fn copy_path(from: String, to: String) -> Result<(), String> {
    blocking(move || copy_leaving(Path::new(&from), Path::new(&to))).await
}

/// Whether `copy` is still as `original` is: a folder always counts, a file while its bytes match.
#[tauri::command]
pub async fn same_file(copy: String, original: String) -> Result<bool, String> {
    blocking(move || unchanged(Path::new(&copy), Path::new(&original))).await
}

/// Removes the file at `path`, if there's one there; never a folder.
#[tauri::command]
pub async fn remove_file(path: String) -> Result<(), String> {
    blocking(move || remove_if_there(Path::new(&path))).await
}

fn remove_if_there(path: &Path) -> io::Result<()> {
    match fs::remove_file(path) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        done => done,
    }
}

fn text_of(path: &Path) -> io::Result<Option<String>> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

/// Copies as the terminal's `cp` with `force: false` does: into folders,
/// making those missing, and never over a file already there, such as one
/// git checked out. Each file keeps when it was last changed, which git goes
/// by in a copy of its index.
fn copy_leaving(from: &Path, to: &Path) -> io::Result<()> {
    if fs::metadata(from)?.is_dir() {
        fs::create_dir_all(to)?;

        for entry in fs::read_dir(from)? {
            let entry = entry?;

            copy_leaving(&entry.path(), &to.join(entry.file_name()))?;
        }

        return Ok(());
    }

    if to.exists() {
        return Ok(());
    }

    if let Some(parent) = to.parent() {
        fs::create_dir_all(parent)?;
    }

    fs::copy(from, to)?;
    keep_time(from, to)
}

/// Gives the copy at `to` the time `from` was last changed. Unix lets a file's
/// owner do so without opening it to write, so a read-only copy is fine.
#[cfg(unix)]
fn keep_time(from: &Path, to: &Path) -> io::Result<()> {
    fs::File::open(to)?.set_modified(fs::metadata(from)?.modified()?)
}

/// Windows keeps the time as it copies.
#[cfg(not(unix))]
fn keep_time(_from: &Path, _to: &Path) -> io::Result<()> {
    Ok(())
}

fn unchanged(copy: &Path, original: &Path) -> io::Result<bool> {
    Ok(fs::metadata(copy)?.is_dir() || fs::read(copy)? == fs::read(original)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::time::{Duration, SystemTime};

    /// A folder of its own under the system's temporary one, gone afterwards.
    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("punktown-files-{name}-{}", std::process::id()));

            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn reads_a_file_or_says_there_is_none() {
        let here = Scratch::new("read");

        fs::write(here.0.join("worktrees.json"), "{}").unwrap();

        assert_eq!(
            text_of(&here.0.join("worktrees.json")).unwrap(),
            Some("{}".to_owned())
        );
        assert_eq!(text_of(&here.0.join("missing.json")).unwrap(), None);
    }

    #[test]
    fn copies_files_and_folders_in_without_writing_over_what_is_there() {
        let checkout = Scratch::new("from");
        let worktree = Scratch::new("to");

        fs::write(checkout.0.join(".env"), "SECRET=1").unwrap();
        fs::create_dir_all(checkout.0.join("config/local")).unwrap();
        fs::write(checkout.0.join("config/local/a.json"), "a").unwrap();
        fs::write(checkout.0.join("config/tracked.json"), "the checkout's").unwrap();
        fs::create_dir_all(worktree.0.join("config")).unwrap();
        fs::write(
            worktree.0.join("config/tracked.json"),
            "as git checked it out",
        )
        .unwrap();

        copy_leaving(&checkout.0.join(".env"), &worktree.0.join(".env")).unwrap();
        copy_leaving(&checkout.0.join("config"), &worktree.0.join("config")).unwrap();

        assert_eq!(
            fs::read_to_string(worktree.0.join(".env")).unwrap(),
            "SECRET=1"
        );
        assert_eq!(
            fs::read_to_string(worktree.0.join("config/local/a.json")).unwrap(),
            "a"
        );
        assert_eq!(
            fs::read_to_string(worktree.0.join("config/tracked.json")).unwrap(),
            "as git checked it out"
        );
    }

    #[test]
    fn copies_a_file_with_the_time_it_was_last_changed() {
        let checkout = Scratch::new("time-from");
        let worktree = Scratch::new("time-to");
        let long_ago = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        let index = checkout.0.join("index");

        fs::write(&index, "as git left it").unwrap();
        fs::File::options()
            .write(true)
            .open(&index)
            .unwrap()
            .set_modified(long_ago)
            .unwrap();

        copy_leaving(&index, &worktree.0.join("index")).unwrap();

        let copied = fs::metadata(worktree.0.join("index")).unwrap();

        assert_eq!(copied.modified().unwrap(), long_ago);
    }

    #[test]
    fn removes_a_file_whether_or_not_it_is_there_but_never_a_folder() {
        let here = Scratch::new("remove");

        fs::write(here.0.join("made.ts"), "new").unwrap();
        fs::create_dir_all(here.0.join("src")).unwrap();

        remove_if_there(&here.0.join("made.ts")).unwrap();
        remove_if_there(&here.0.join("never-made.ts")).unwrap();

        assert!(!here.0.join("made.ts").exists());
        assert!(remove_if_there(&here.0.join("src")).is_err());
        assert!(here.0.join("src").is_dir());
    }

    #[test]
    fn knows_a_copy_still_as_it_was_from_one_changed() {
        let here = Scratch::new("same");

        fs::write(here.0.join("original"), "SECRET=1").unwrap();
        fs::write(here.0.join("kept"), "SECRET=1").unwrap();
        fs::write(here.0.join("changed"), "SECRET=2").unwrap();
        fs::create_dir_all(here.0.join("folder")).unwrap();

        assert!(unchanged(&here.0.join("kept"), &here.0.join("original")).unwrap());
        assert!(!unchanged(&here.0.join("changed"), &here.0.join("original")).unwrap());
        assert!(unchanged(&here.0.join("folder"), &here.0.join("original")).unwrap());
    }
}
