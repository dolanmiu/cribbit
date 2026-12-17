//! Git, run in a checkout for the window.
//!
//! The window measures what each of a checkout's tasks did with git, as the
//! terminal does, so a report says what git shows and not only what the agent
//! says. A web view can't start a program, so it asks this side to run git.

use std::collections::HashMap;
use std::process::Command;

use crate::agents::login_environment;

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
    let output = Command::new("git")
        .args(args)
        .current_dir(cwd)
        .env_clear()
        .envs(environment)
        .envs(env)
        .output()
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
                std::env::temp_dir().join(format!("cribbit-git-{name}-{}", std::process::id()));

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
                &["config", "--get", "cribbit.test"],
                &[
                    ("GIT_CONFIG_COUNT", "1"),
                    ("GIT_CONFIG_KEY_0", "cribbit.test"),
                    ("GIT_CONFIG_VALUE_0", "kept"),
                ]
            )
            .unwrap(),
            "kept"
        );
    }

    #[test]
    fn says_what_git_said_went_wrong() {
        let outside = Scratch::new("outside");
        let error = run(&outside, &["rev-parse", "--verify", "HEAD"], &[]).unwrap_err();

        assert!(!error.is_empty());
    }
}
