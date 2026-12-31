//! This computer's turns to run an agent, shared with the terminal.
//!
//! Every runner on the computer takes a turn before it starts a task's agent,
//! so a limit the person sets holds across the terminal and this app alike.
//! The terminal keeps a file for each turn in its config folder's
//! `agent-turns`, named for the process holding it, takes one only while a
//! `counting` folder it made locks the others out, and allows as many as
//! `agents.json` says. This side does the same, in the same folder, and the
//! window waits and asks again while none is free.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use serde::{Deserialize, Serialize};

use crate::agents::login_environment;
use crate::checkouts::{config_dir, new_id};

/// The most agents someone may let this computer run at once, as the terminal allows.
const MOST_AT_ONCE: u32 = 50;

/// How long a lock may stand before it's taken as left by a process that died holding it.
const STALE_LOCK: Duration = Duration::from_secs(10);

/// How often to try the lock again while another runner holds it, for the moment it takes.
const LOCK_RETRY: Duration = Duration::from_millis(25);

/// `agents.json`, as the terminal writes it.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AgentsSettings {
    at_once: Option<u32>,
}

/// How many agents may work at once, or `None` for any number, including
/// when nothing is saved or it doesn't read.
fn read_at_once(dir: &Path) -> Option<u32> {
    fs::read_to_string(dir.join("agents.json"))
        .ok()
        .and_then(|text| serde_json::from_str::<AgentsSettings>(&text).ok())
        .and_then(|settings| settings.at_once)
        .filter(|at_once| (1..=MOST_AT_ONCE).contains(at_once))
}

fn save_at_once(dir: &Path, at_once: Option<u32>) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let text = serde_json::to_string_pretty(&AgentsSettings { at_once })?;

    fs::write(dir.join("agents.json"), format!("{text}\n"))
}

/// Whether a process is still running: one we may not signal still is.
#[cfg(unix)]
fn is_running(pid: u32) -> bool {
    let Ok(pid) = libc::pid_t::try_from(pid) else {
        return false;
    };

    // SAFETY: `kill` with signal 0 only asks whether the process exists.
    let found = unsafe { libc::kill(pid, 0) } == 0;

    found || io::Error::last_os_error().raw_os_error() == Some(libc::EPERM)
}

/// Whether a process is still running, as Windows' own process list says.
/// If the list can't be read, the turn is left be rather than taken away.
#[cfg(windows)]
fn is_running(pid: u32) -> bool {
    std::process::Command::new("tasklist")
        .args(["/FI", &format!("PID eq {pid}"), "/NH", "/FO", "CSV"])
        .output()
        .map(|output| String::from_utf8_lossy(&output.stdout).contains(&format!("\"{pid}\"")))
        .unwrap_or(true)
}

/// The process holding a turn, from its file's name.
fn holder_of(name: &str) -> Option<u32> {
    name.split('-').next()?.parse().ok()
}

/// The turns held now by running processes, freeing any left by one that
/// ended without giving them back, such as a terminal that crashed.
fn turns_held(folder: &Path, is_alive: &impl Fn(u32) -> bool) -> io::Result<Vec<String>> {
    let entries = match fs::read_dir(folder) {
        Ok(entries) => entries,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error),
    };
    let mut held = Vec::new();

    for entry in entries {
        let name = entry?.file_name().to_string_lossy().into_owned();

        if !name.ends_with(".turn") {
            continue;
        }

        if holder_of(&name).is_some_and(is_alive) {
            held.push(name);
        } else {
            // Another runner may have freed it first.
            let _ = fs::remove_file(folder.join(&name));
        }
    }

    Ok(held)
}

/// Runs `work` while no other runner on this computer is counting turns, so
/// two can't both take the last one. A folder is made atomically or not at
/// all, so it serves as the lock.
fn counting<T>(folder: &Path, work: impl FnOnce() -> io::Result<T>) -> io::Result<T> {
    let lock = folder.join("counting");

    loop {
        match fs::create_dir(&lock) {
            Ok(()) => break,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
                let stale = fs::metadata(&lock)
                    .and_then(|metadata| metadata.modified())
                    .ok()
                    .and_then(|made| SystemTime::now().duration_since(made).ok())
                    .is_some_and(|age| age > STALE_LOCK);

                if stale {
                    let _ = fs::remove_dir_all(&lock);
                } else {
                    std::thread::sleep(LOCK_RETRY);
                }
            }
            Err(error) => return Err(error),
        }
    }

    let result = work();
    let _ = fs::remove_dir_all(&lock);

    result
}

/// Takes a turn for `pid` if fewer than `at_once` are held, giving its file's name.
fn take_turn(
    folder: &Path,
    at_once: Option<u32>,
    pid: u32,
    is_alive: impl Fn(u32) -> bool,
) -> io::Result<Option<String>> {
    fs::create_dir_all(folder)?;

    counting(folder, || {
        let held = turns_held(folder, &is_alive)?;

        if at_once.is_some_and(|most| held.len() >= most as usize) {
            return Ok(None);
        }

        let name = format!(
            "{pid}-{}.turn",
            new_id().map_err(|error| io::Error::other(error.to_string()))?
        );

        fs::write(folder.join(&name), "")?;
        Ok(Some(name))
    })
}

/// Gives a turn back. Only a turn's own name is taken, never a path out of the folder.
fn give_turn(folder: &Path, name: &str) -> io::Result<()> {
    if name.contains(['/', '\\']) || !name.ends_with(".turn") {
        return Err(io::Error::other("That isn't a turn."));
    }

    match fs::remove_file(folder.join(name)) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

fn here() -> Result<PathBuf, String> {
    config_dir(login_environment())
        .ok_or_else(|| "There's no home folder to keep this computer's turns in.".into())
}

/// What came of asking for a turn: the turn, or `None` while the computer
/// already runs as many agents as `at_once` allows.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TurnTaken {
    turn: Option<String>,
    at_once: Option<u32>,
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce(PathBuf) -> io::Result<T> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(move || work(here()?).map_err(|error| error.to_string()))
        .await
        .map_err(|error| error.to_string())?
}

/// Takes a turn to run an agent, if one is free now. The window asks again
/// while none is.
#[tauri::command]
pub async fn take_agent_turn() -> Result<TurnTaken, String> {
    blocking(|dir| {
        let at_once = read_at_once(&dir);
        let turn = take_turn(
            &dir.join("agent-turns"),
            at_once,
            std::process::id(),
            is_running,
        )?;

        Ok(TurnTaken { turn, at_once })
    })
    .await
}

/// Gives back a turn as its task ends, so another agent can start.
#[tauri::command]
pub async fn give_agent_turn(turn: String) -> Result<(), String> {
    blocking(move |dir| give_turn(&dir.join("agent-turns"), &turn)).await
}

/// How many agents may work at once on this computer, or `None` for any number.
#[tauri::command]
pub async fn agents_at_once() -> Result<Option<u32>, String> {
    blocking(|dir| Ok(read_at_once(&dir))).await
}

/// Sets how many agents may work at once on this computer, for every runner
/// on it from its next task, or lets any number.
#[tauri::command]
pub async fn set_agents_at_once(at_once: Option<u32>) -> Result<(), String> {
    if at_once.is_some_and(|most| !(1..=MOST_AT_ONCE).contains(&most)) {
        return Err(format!("Choose 1 to {MOST_AT_ONCE} agents at once."));
    }

    blocking(move |dir| save_at_once(&dir, at_once)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("punktown-turns-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn both_alive(pid: u32) -> bool {
        pid == 100 || pid == 200
    }

    #[test]
    fn lets_as_many_agents_work_at_once_as_allowed_across_processes() {
        let scratch = Scratch::new("limit");
        let folder = scratch.0.join("agent-turns");

        let first = take_turn(&folder, Some(2), 100, both_alive)
            .unwrap()
            .unwrap();
        assert!(take_turn(&folder, Some(2), 200, both_alive)
            .unwrap()
            .is_some());
        assert_eq!(take_turn(&folder, Some(2), 200, both_alive).unwrap(), None);

        give_turn(&folder, &first).unwrap();
        give_turn(&folder, &first).unwrap();
        assert!(take_turn(&folder, Some(2), 200, both_alive)
            .unwrap()
            .is_some());
        assert!(first.starts_with("100-") && first.ends_with(".turn"));
    }

    #[test]
    fn counts_every_agent_with_no_limit_set() {
        let scratch = Scratch::new("any");
        let folder = scratch.0.join("agent-turns");

        for _ in 0..3 {
            assert!(take_turn(&folder, None, 100, both_alive).unwrap().is_some());
        }

        assert_eq!(turns_held(&folder, &both_alive).unwrap().len(), 3);
    }

    #[test]
    fn frees_a_turn_left_by_a_process_that_ended() {
        let scratch = Scratch::new("gone");
        let folder = scratch.0.join("agent-turns");

        take_turn(&folder, Some(1), 300, |_| true).unwrap().unwrap();

        assert!(take_turn(&folder, Some(1), 100, both_alive)
            .unwrap()
            .is_some());
    }

    #[test]
    fn gives_back_only_a_turn_in_its_folder() {
        let scratch = Scratch::new("give");
        let folder = scratch.0.join("agent-turns");

        assert!(give_turn(&folder, "../agents.json").is_err());
        assert!(give_turn(&folder, "100-a.json").is_err());
        assert!(give_turn(&folder, "100-gone.turn").is_ok());
    }

    #[test]
    fn reads_and_saves_the_limit_as_the_terminal_does() {
        let scratch = Scratch::new("settings");

        assert_eq!(read_at_once(&scratch.0), None);

        save_at_once(&scratch.0, Some(3)).unwrap();
        assert_eq!(read_at_once(&scratch.0), Some(3));
        assert_eq!(
            fs::read_to_string(scratch.0.join("agents.json")).unwrap(),
            "{\n  \"atOnce\": 3\n}\n"
        );

        fs::write(scratch.0.join("agents.json"), r#"{ "atOnce": 2.5 }"#).unwrap();
        assert_eq!(read_at_once(&scratch.0), None);

        fs::write(scratch.0.join("agents.json"), r#"{ "atOnce": 0 }"#).unwrap();
        assert_eq!(read_at_once(&scratch.0), None);
    }

    #[test]
    fn this_process_is_running() {
        assert!(is_running(std::process::id()));
    }
}
