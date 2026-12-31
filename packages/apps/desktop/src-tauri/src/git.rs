//! Git and `gh`, run in a checkout for the window.
//!
//! The window measures what each of a checkout's tasks did with git, as the
//! terminal does, so a report says what git shows and not only what the agent
//! says, keeps worktrees with it, and opens a task's pull request with `gh`,
//! GitHub's command line, signed in as the person. A web view can't start a
//! program, so it asks this side to run them.

use std::collections::HashMap;
use std::io;
use std::process::{Command, Output};

use serde::Serialize;

use crate::agents::login_environment;

/// Why `gh` gave nothing back: it isn't installed, or what it said went wrong.
#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GhFailure {
    missing: bool,
    said: String,
}

/// Runs `gh` in `cwd`, in the person's own environment, and gives back what
/// it printed, trimmed, or why it couldn't.
#[tauri::command]
pub async fn run_gh(cwd: String, args: Vec<String>) -> Result<String, GhFailure> {
    tauri::async_runtime::spawn_blocking(move || gh("gh", &cwd, &args, login_environment()))
        .await
        .map_err(|error| GhFailure {
            missing: false,
            said: error.to_string(),
        })?
}

/// Runs `program` as `gh`, which tests name something else.
fn gh(
    program: &str,
    cwd: &str,
    args: &[String],
    environment: &HashMap<String, String>,
) -> Result<String, GhFailure> {
    let output =
        run(program, cwd, args, environment, &HashMap::new()).map_err(|error| GhFailure {
            missing: error.kind() == io::ErrorKind::NotFound,
            said: format!("Couldn't run gh: {error}"),
        })?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
    } else {
        Err(GhFailure {
            missing: false,
            said: String::from_utf8_lossy(&output.stderr).trim().to_owned(),
        })
    }
}

/// Runs `program` in `cwd` with exactly `environment`, and `env` over it.
fn run(
    program: &str,
    cwd: &str,
    args: &[String],
    environment: &HashMap<String, String>,
    env: &HashMap<String, String>,
) -> io::Result<Output> {
    Command::new(program)
        .args(args)
        .current_dir(cwd)
        .env_clear()
        .envs(environment)
        .envs(env)
        .output()
}

/// Runs git in `cwd`, in the person's own environment with `env` laid over
/// it, and gives back what it printed but for the line end, or what it said
/// went wrong.
#[tauri::command]
pub async fn run_git(
    cwd: String,
    args: Vec<String>,
    env: Option<HashMap<String, String>>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        git(&cwd, &args, login_environment(), &env.unwrap_or_default())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Runs git in `cwd` with exactly `environment`, and `env` over it. Only the
/// end is trimmed, as the terminal trims it: `--porcelain` starts some
/// entries with a space.
fn git(
    cwd: &str,
    args: &[String],
    environment: &HashMap<String, String>,
    env: &HashMap<String, String>,
) -> Result<String, String> {
    let output = run("git", cwd, args, environment, env)
        .map_err(|error| format!("Couldn't run git: {error}"))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout)
            .trim_end()
            .to_owned())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).trim().to_owned())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    /// A folder of its own under the system's temporary one, gone afterwards.
    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("punktown-git-{name}-{}", std::process::id()));

            std::fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }

        fn path(&self) -> &str {
            self.0.to_str().unwrap()
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn run(at: &Scratch, args: &[&str], env: &[(&str, &str)]) -> Result<String, String> {
        let args: Vec<String> = args.iter().map(|arg| (*arg).to_owned()).collect();
        let env = env
            .iter()
            .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
            .collect();

        git(at.path(), &args, &std::env::vars().collect(), &env)
    }

    #[test]
    fn runs_git_in_the_checkout_and_gives_back_what_it_printed() {
        let checkout = Scratch::new("runs");

        run(&checkout, &["init", "-q", "-b", "main"], &[]).unwrap();

        assert_eq!(
            run(&checkout, &["branch", "--show-current"], &[]).unwrap(),
            "main"
        );
        assert_eq!(
            run(
                &checkout,
                &["config", "--get", "punktown.test"],
                &[
                    ("GIT_CONFIG_COUNT", "1"),
                    ("GIT_CONFIG_KEY_0", "punktown.test"),
                    ("GIT_CONFIG_VALUE_0", "kept"),
                ]
            )
            .unwrap(),
            "kept"
        );
    }

    #[test]
    fn tells_a_missing_gh_from_what_gh_said_went_wrong() {
        let here = Scratch::new("gh");
        let environment: HashMap<String, String> = std::env::vars().collect();
        let missing = gh("punktown-no-such-gh", here.path(), &[], &environment).unwrap_err();
        // Git stands in for gh, refusing as gh would, by what it prints on stderr.
        let refused = gh(
            "git",
            here.path(),
            &[
                "rev-parse".to_owned(),
                "--verify".to_owned(),
                "HEAD".to_owned(),
            ],
            &environment,
        )
        .unwrap_err();

        assert!(missing.missing);
        assert!(!refused.missing);
        assert!(!refused.said.is_empty());
        assert_eq!(
            gh("git", here.path(), &["--version".to_owned()], &environment)
                .unwrap()
                .split(' ')
                .next(),
            Some("git")
        );
    }

    #[test]
    fn says_what_git_said_went_wrong() {
        let outside = Scratch::new("outside");
        let error = run(&outside, &["rev-parse", "--verify", "HEAD"], &[]).unwrap_err();

        assert!(!error.is_empty());
    }
}
