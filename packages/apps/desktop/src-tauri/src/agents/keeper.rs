//! Ends the agents' process groups if the app goes without ending them.
//!
//! The app ends every agent as it quits, but an app that crashes, is force
//! quit or is killed outright runs none of its own code, and each agent leads
//! a process group of its own, so nothing else would end what it started,
//! such as a dev server, and the next runner to take the critter over would
//! start work beside it. So the first agent starts a keeper: this same
//! program, run with `--keep-agents`, so it needs nothing else installed. The
//! app tells it on its stdin of each group it starts (`+<pid>`) and each it
//! has ended (`-<pid>`). Once that stdin closes, which happens whenever the
//! app ends, however it ends, the keeper asks every group still listed to
//! finish, and ends what's left after the grace an agent gets.

use std::collections::BTreeSet;
use std::io::{self, BufRead, Write};
use std::process::{ChildStdin, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use super::process::GRACE;
use super::signal;

/// The flag that runs this program as the keeper, rather than as the app.
pub const KEEPER_FLAG: &str = "--keep-agents";

/// A keeper running beside the app, to be told of each agent's group.
pub struct Keeper {
    stdin: Mutex<Option<ChildStdin>>,
}

impl Keeper {
    /// Starts this program again as a keeper, in a process group of its own,
    /// so whatever ends the app's group, such as a terminal's hang-up while
    /// developing, doesn't end the keeper with it.
    pub fn start() -> io::Result<Self> {
        let mut command = Command::new(std::env::current_exe()?);

        command
            .arg(KEEPER_FLAG)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        #[cfg(unix)]
        {
            use std::os::unix::process::CommandExt;

            command.process_group(0);
        }

        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;

            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = command.spawn()?;
        let stdin = child.stdin.take();

        // It outlives the app by design, but one that goes first is reaped.
        std::thread::spawn(move || {
            let _ = child.wait();
        });

        Ok(Self {
            stdin: Mutex::new(stdin),
        })
    }

    /// Tells the keeper `line`. One that has gone hears nothing more, and the
    /// app still ends its agents itself whenever it quits as it should.
    pub fn tell(&self, line: &str) {
        let Ok(mut stdin) = self.stdin.lock() else {
            return;
        };
        let told = stdin
            .as_mut()
            .map(|pipe| writeln!(pipe, "{line}").and_then(|()| pipe.flush()));

        if matches!(told, Some(Err(_))) {
            stdin.take();
        }
    }
}

/// What the keeper does to a group still listed once the app has gone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ending {
    /// Asks it to finish.
    Finish,
    /// Ends what's left of it.
    End,
}

/// The keeper's work: follows the groups `input` lists until it closes, then
/// asks each still listed to finish and, after `grace`, ends what's left.
pub fn keep(input: impl BufRead, grace: Duration, signal: impl Fn(u32, Ending)) {
    let mut groups = BTreeSet::new();

    for line in input.lines().map_while(Result::ok) {
        let pid = line.get(1..).and_then(|pid| pid.trim().parse::<u32>().ok());

        match (line.chars().next(), pid) {
            (Some('+'), Some(pid)) => {
                groups.insert(pid);
            }
            (Some('-'), Some(pid)) => {
                groups.remove(&pid);
            }
            _ => {}
        }
    }

    if groups.is_empty() {
        return;
    }

    groups.iter().for_each(|&pid| signal(pid, Ending::Finish));
    std::thread::sleep(grace);
    groups.iter().for_each(|&pid| signal(pid, Ending::End));
}

/// Runs this program as the keeper, and exits once it has done its work.
pub fn run_as_keeper() -> ! {
    #[cfg(unix)]
    // SAFETY: ignoring a signal reads and writes none of this program's memory.
    unsafe {
        libc::signal(libc::SIGHUP, libc::SIG_IGN);
        libc::signal(libc::SIGINT, libc::SIG_IGN);
    }

    keep(io::stdin().lock(), GRACE, |pid, ending| match ending {
        Ending::Finish => signal::terminate(pid),
        Ending::End => signal::kill(pid),
    });
    std::process::exit(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    fn kept(input: &str) -> Vec<(u32, Ending)> {
        let signalled = Mutex::new(Vec::new());

        keep(input.as_bytes(), Duration::ZERO, |pid, ending| {
            signalled.lock().unwrap().push((pid, ending));
        });

        signalled.into_inner().unwrap()
    }

    #[test]
    fn ends_the_groups_still_listed_once_the_app_has_gone() {
        assert_eq!(
            kept("+11\n+12\n-11\nnonsense\n+\n"),
            vec![(12, Ending::Finish), (12, Ending::End)]
        );
    }

    #[test]
    fn leaves_at_once_when_every_group_has_ended() {
        assert_eq!(kept("+11\n-11\n"), vec![]);
        assert_eq!(kept(""), vec![]);
    }

    #[cfg(unix)]
    #[test]
    fn ends_a_real_group_and_what_it_started() {
        use std::os::unix::process::{CommandExt, ExitStatusExt};

        let mut group = Command::new("/bin/sh")
            .args(["-c", "sleep 30 & sleep 30"])
            .process_group(0)
            .spawn()
            .unwrap();

        keep(
            format!("+{}\n", group.id()).as_bytes(),
            Duration::from_millis(200),
            |pid, ending| match ending {
                Ending::Finish => signal::terminate(pid),
                Ending::End => signal::kill(pid),
            },
        );

        assert!(group.wait().unwrap().signal().is_some());
    }
}
