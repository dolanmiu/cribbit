//! Signals an agent and everything it started.
//!
//! Elsewhere than Windows each agent leads a process group of its own, so a
//! negative id reaches the whole group, even once the agent itself has gone.
//! Windows has no groups, so `taskkill /T` walks the agent's children instead.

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
