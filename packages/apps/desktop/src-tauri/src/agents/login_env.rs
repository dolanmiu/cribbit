//! The environment a person's own terminal would give a program.
//!
//! An app opened from the Dock or Finder starts with almost nothing: a bare
//! `PATH` without `npx`, and none of the API keys people set in their shell's
//! profile. An agent started with that couldn't even be found, let alone sign
//! in. So the desktop app asks the person's login shell for its environment
//! once, as editors do, and starts every agent with it.

use std::collections::HashMap;
use std::sync::OnceLock;

/// The environment to start agents with: this app's own, with the login
/// shell's laid over it. Worked out the first time it's asked for.
pub fn login_environment() -> &'static HashMap<String, String> {
    static ENVIRONMENT: OnceLock<HashMap<String, String>> = OnceLock::new();

    ENVIRONMENT.get_or_init(|| {
        let mut environment: HashMap<String, String> = std::env::vars().collect();

        if let Some(shell) = login_shell() {
            environment.extend(read_shell_environment(&shell).unwrap_or_default());
        }

        without_repository(environment)
    })
}

/// The variables that point git at one particular repository, as
/// `git rev-parse --local-env-vars` lists them.
const REPOSITORY_VARIABLES: [&str; 15] = [
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
    "GIT_CONFIG",
    "GIT_CONFIG_PARAMETERS",
    "GIT_CONFIG_COUNT",
    "GIT_OBJECT_DIRECTORY",
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_IMPLICIT_WORK_TREE",
    "GIT_GRAFT_FILE",
    "GIT_INDEX_FILE",
    "GIT_NO_REPLACE_OBJECTS",
    "GIT_REPLACE_REF_BASE",
    "GIT_PREFIX",
    "GIT_SHALLOW_FILE",
    "GIT_COMMON_DIR",
];

/// `environment` without anything that points git at a repository, so an
/// agent's git finds the repository from the checkout it works in, as the
/// terminal's does, even if a profile or the app's launcher set one.
fn without_repository(mut environment: HashMap<String, String>) -> HashMap<String, String> {
    environment.retain(|name, _| !REPOSITORY_VARIABLES.contains(&name.to_uppercase().as_str()));
    environment
}

/// The person's shell, which Windows has no use for: its apps get the
/// person's whole environment already.
fn login_shell() -> Option<String> {
    if cfg!(windows) {
        return None;
    }

    std::env::var("SHELL")
        .ok()
        .filter(|shell| !shell.trim().is_empty())
}

#[cfg(unix)]
mod shell {
    use std::io::Read;
    use std::process::{Command, Stdio};
    use std::time::{Duration, Instant};

    /// Comes before the environment in what the shell prints, so anything a
    /// profile prints first is skipped.
    pub const MARKER: &str = "__PUNKTOWN_ENVIRONMENT__";

    /// How long a shell gets to start before it's given up on, so a profile
    /// that waits on something never holds an agent up for long.
    const PATIENCE: Duration = Duration::from_secs(10);

    /// What `shell` prints as an interactive login shell (which reads every
    /// profile people set their `PATH` and keys in), or `None` if it fails.
    pub fn run(shell: &str) -> Option<Vec<u8>> {
        let mut child = Command::new(shell)
            .args([
                "-l",
                "-i",
                "-c",
                &format!("printf %s {MARKER}; /usr/bin/env -0"),
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let mut stdout = child.stdout.take()?;
        let reader = std::thread::spawn(move || {
            let mut printed = Vec::new();
            stdout.read_to_end(&mut printed).map(|_| printed)
        });
        let started = Instant::now();

        while child.try_wait().ok()?.is_none() {
            if started.elapsed() > PATIENCE {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }

            std::thread::sleep(Duration::from_millis(20));
        }

        reader.join().ok()?.ok()
    }
}

/// The environment `shell` gives a login session, if it gives one at all.
#[cfg(unix)]
fn read_shell_environment(shell: &str) -> Option<HashMap<String, String>> {
    shell::run(shell).map(|printed| parse_environment(&printed, shell::MARKER))
}

#[cfg(not(unix))]
fn read_shell_environment(_shell: &str) -> Option<HashMap<String, String>> {
    None
}

/// Reads `env -0`'s output, which comes after `marker`. Each variable ends in
/// a zero byte, so values that span lines come through whole.
fn parse_environment(printed: &[u8], marker: &str) -> HashMap<String, String> {
    let text = String::from_utf8_lossy(printed);
    let Some((_, listed)) = text.split_once(marker) else {
        return HashMap::new();
    };

    listed
        .split('\0')
        .filter_map(|entry| entry.split_once('='))
        .filter(|(name, _)| !name.is_empty() && !name.contains(char::is_whitespace))
        .map(|(name, value)| (name.to_owned(), value.to_owned()))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_variables_after_whatever_a_profile_prints() {
        let printed = b"Welcome back!\n__MARK__PATH=/opt/bin:/usr/bin\0NOTE=two\nlines\0EMPTY=\0";

        let environment = parse_environment(printed, "__MARK__");

        assert_eq!(environment["PATH"], "/opt/bin:/usr/bin");
        assert_eq!(environment["NOTE"], "two\nlines");
        assert_eq!(environment["EMPTY"], "");
        assert_eq!(environment.len(), 3);
    }

    #[test]
    fn leaves_out_whatever_points_git_at_a_repository() {
        let environment = without_repository(HashMap::from([
            ("PATH".to_owned(), "/usr/bin".to_owned()),
            ("GIT_DIR".to_owned(), "/elsewhere/.git".to_owned()),
            ("GIT_WORK_TREE".to_owned(), "/elsewhere".to_owned()),
            ("GIT_AUTHOR_NAME".to_owned(), "Sam".to_owned()),
        ]));

        assert_eq!(environment.len(), 2);
        assert!(environment.contains_key("PATH"));
        assert!(environment.contains_key("GIT_AUTHOR_NAME"));
    }

    #[test]
    fn finds_nothing_when_the_shell_never_got_as_far() {
        assert!(parse_environment(b"command not found", "__MARK__").is_empty());
    }

    #[cfg(unix)]
    #[test]
    fn asks_a_login_shell_for_its_environment() {
        let environment = read_shell_environment("/bin/sh").expect("sh starts");

        assert!(environment.contains_key("PATH"));
    }
}
