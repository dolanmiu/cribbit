//! One agent's process: started in its checkout, each line it writes passed
//! on, lines written to it in turn, and stopped along with whatever it started.

use std::collections::HashMap;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::path::Path;
use std::process::{ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;

/// How much of what the agent printed to stderr is kept, to say why it failed.
const KEPT_ERRORS: usize = 1500;

/// How long an agent told to stop gets to wind down before it is ended.
const GRACE: Duration = Duration::from_secs(3);

/// What the window hears from an agent it started.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum AgentEvent {
    /// A line the agent wrote on stdout, which in ACP is one message.
    Line { line: String },
    /// The agent has gone: how it exited, and the end of what it said on
    /// stderr, which is all there is to say why if it went too soon.
    Exit { code: Option<i32>, errors: String },
}

/// An agent running in a checkout.
pub struct AgentProcess {
    pid: u32,
    stdin: Mutex<Option<ChildStdin>>,
    /// Set once the agent and everything holding its output have gone, so a
    /// stop that comes later signals nobody (whose id may since be reused).
    gone: Arc<AtomicBool>,
}

/// The command that starts `launch`. Windows starts `npx` and the like
/// through `cmd`, as `npx.cmd`, without a console window flashing up. Anywhere
/// else, the agent leads a process group of its own, so stopping it stops the
/// programs it starts too (`npx` starts the agent itself).
fn command(launch: &[String]) -> io::Result<Command> {
    let (program, args) = launch
        .split_first()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "There's no agent to start."))?;

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;

        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let mut command = Command::new("cmd");

        command
            .arg("/C")
            .arg(program)
            .args(args)
            .creation_flags(CREATE_NO_WINDOW);

        Ok(command)
    }

    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;

        let mut command = Command::new(program);

        command.args(args).process_group(0);

        Ok(command)
    }
}

/// Passes each line `output` carries to `on_line`, until it closes.
fn pass_on_lines(output: impl Read, on_line: impl Fn(String)) {
    let mut reader = BufReader::new(output);
    let mut line = Vec::new();

    loop {
        line.clear();

        match reader.read_until(b'\n', &mut line) {
            Ok(0) | Err(_) => return,
            Ok(_) => {
                let text = String::from_utf8_lossy(&line);
                let text = text.trim_end_matches(['\r', '\n']);

                if !text.is_empty() {
                    on_line(text.to_owned());
                }
            }
        }
    }
}

/// The last `KEPT_ERRORS` characters `errors` carries before it closes.
fn keep_last_errors(mut errors: impl Read) -> String {
    let mut kept = Vec::new();
    let mut chunk = [0u8; 4096];

    while let Ok(read) = errors.read(&mut chunk) {
        if read == 0 {
            break;
        }

        kept.extend_from_slice(&chunk[..read]);

        // Bytes, not characters, so keep plenty: a character is at most four.
        if kept.len() > KEPT_ERRORS * 8 {
            kept.drain(..kept.len() - KEPT_ERRORS * 4);
        }
    }

    let text = String::from_utf8_lossy(&kept);
    let count = text.chars().count();

    text.chars()
        .skip(count.saturating_sub(KEPT_ERRORS))
        .collect()
}

mod signal {
    /// Asks the agent and everything it started to finish.
    #[cfg(unix)]
    pub fn terminate(pid: u32) {
        send(pid, libc::SIGTERM);
    }

    /// Ends the agent and everything it started, finished or not.
    #[cfg(unix)]
    pub fn kill(pid: u32) {
        send(pid, libc::SIGKILL);
    }

    #[cfg(unix)]
    fn send(pid: u32, signal: libc::c_int) {
        if let Ok(group) = libc::pid_t::try_from(pid) {
            // A negative id signals the whole group the agent leads.
            // SAFETY: `kill` reads only its two integer arguments.
            unsafe {
                libc::kill(-group, signal);
            }
        }
    }

    #[cfg(windows)]
    pub fn terminate(pid: u32) {
        taskkill(pid, &[]);
    }

    #[cfg(windows)]
    pub fn kill(pid: u32) {
        taskkill(pid, &["/F"]);
    }

    /// `/T` takes the agent's own children with it.
    #[cfg(windows)]
    fn taskkill(pid: u32, extra: &[&str]) {
        use std::os::windows::process::CommandExt;

        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T"])
            .args(extra)
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
}

impl AgentProcess {
    /// Starts `launch` in `cwd` with `environment` and nothing else, calling
    /// `on_event` with each line it writes and, last of all, its exit.
    pub fn start(
        launch: &[String],
        cwd: &Path,
        environment: &HashMap<String, String>,
        on_event: impl Fn(AgentEvent) + Send + 'static,
    ) -> io::Result<Self> {
        let mut child = command(launch)?
            .current_dir(cwd)
            .env_clear()
            .envs(environment)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()?;
        let pid = child.id();
        let stdin = child.stdin.take();
        let (Some(stdout), Some(stderr)) = (child.stdout.take(), child.stderr.take()) else {
            let _ = child.kill();
            return Err(io::Error::other("The agent's output couldn't be read."));
        };
        let gone = Arc::new(AtomicBool::new(false));
        let errors = std::thread::spawn(move || keep_last_errors(stderr));
        let marked = Arc::clone(&gone);

        std::thread::spawn(move || {
            pass_on_lines(stdout, |line| on_event(AgentEvent::Line { line }));

            let code = child.wait().ok().and_then(|status| status.code());

            marked.store(true, Ordering::SeqCst);
            on_event(AgentEvent::Exit {
                code,
                errors: errors.join().unwrap_or_default(),
            });
        });

        Ok(Self {
            pid,
            stdin: Mutex::new(stdin),
            gone,
        })
    }

    /// Writes `line` to the agent, as one ACP message.
    pub fn send(&self, line: &str) -> io::Result<()> {
        let mut stdin = self
            .stdin
            .lock()
            .map_err(|_| io::Error::other("The agent's input was lost."))?;
        let pipe = stdin.as_mut().ok_or_else(|| {
            io::Error::new(io::ErrorKind::BrokenPipe, "The agent has been stopped.")
        })?;

        pipe.write_all(line.as_bytes())?;
        pipe.write_all(b"\n")?;
        pipe.flush()
    }

    /// Stops the agent: its input closes and it's asked to finish, and
    /// whatever is left of it a moment later is ended.
    pub fn stop(&self) {
        if let Ok(mut stdin) = self.stdin.lock() {
            stdin.take();
        }

        if self.gone.load(Ordering::SeqCst) {
            return;
        }

        signal::terminate(self.pid);

        let (pid, gone) = (self.pid, Arc::clone(&self.gone));

        std::thread::spawn(move || {
            std::thread::sleep(GRACE);

            if !gone.load(Ordering::SeqCst) {
                signal::kill(pid);
            }
        });
    }
}

#[cfg(all(test, unix))]
mod tests {
    use std::sync::mpsc;

    use super::*;

    fn launch(script: &str) -> Vec<String> {
        vec!["/bin/sh".into(), "-c".into(), script.into()]
    }

    fn run(script: &str, cwd: &Path) -> (AgentProcess, mpsc::Receiver<AgentEvent>) {
        let (sender, events) = mpsc::channel();
        let environment = HashMap::from([("GREETING".to_owned(), "hello".to_owned())]);
        let agent = AgentProcess::start(&launch(script), cwd, &environment, move |event| {
            let _ = sender.send(event);
        })
        .expect("the agent starts");

        (agent, events)
    }

    fn next(events: &mpsc::Receiver<AgentEvent>) -> AgentEvent {
        events
            .recv_timeout(Duration::from_secs(5))
            .expect("the agent says something")
    }

    #[test]
    fn passes_each_line_on_and_writes_back_to_it() {
        let (agent, events) = run("read line; echo \"$GREETING $line\"", Path::new("/"));

        agent.send(r#"{"jsonrpc":"2.0"}"#).unwrap();

        assert_eq!(
            next(&events),
            AgentEvent::Line {
                line: r#"hello {"jsonrpc":"2.0"}"#.into()
            }
        );
        assert_eq!(
            next(&events),
            AgentEvent::Exit {
                code: Some(0),
                errors: String::new()
            }
        );
    }

    #[test]
    fn starts_in_the_checkout_with_only_the_environment_it_was_given() {
        let checkout = std::env::temp_dir().canonicalize().unwrap();
        let (_agent, events) = run("pwd; echo \"${HOME:-no home}\"", &checkout);

        assert_eq!(
            next(&events),
            AgentEvent::Line {
                line: checkout.to_string_lossy().into_owned()
            }
        );
        assert_eq!(
            next(&events),
            AgentEvent::Line {
                line: "no home".into()
            }
        );
    }

    #[test]
    fn says_why_when_the_agent_dies() {
        let (_agent, events) = run("echo 'no API key' >&2; exit 3", Path::new("/"));

        assert_eq!(
            next(&events),
            AgentEvent::Exit {
                code: Some(3),
                errors: "no API key\n".into()
            }
        );
    }

    #[test]
    fn stops_the_agent_and_what_it_started() {
        let (agent, events) = run("sleep 30 & sleep 30; echo late", Path::new("/"));

        agent.stop();

        assert!(matches!(next(&events), AgentEvent::Exit { code: None, .. }));
        assert!(agent.send("anything").is_err());
    }

    #[test]
    fn keeps_only_the_end_of_a_long_complaint() {
        let complaint = format!("{}the end", "x".repeat(10_000));
        let kept = keep_last_errors(complaint.as_bytes());

        assert_eq!(kept.chars().count(), KEPT_ERRORS);
        assert!(kept.ends_with("the end"));
    }
}
