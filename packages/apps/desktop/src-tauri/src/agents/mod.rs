//! The agents behind the critters that live in this computer's checkouts.
//!
//! The window runs each task with its agent over the Agent Client Protocol,
//! the same way the terminal does, but a web view can't start a program. So
//! this side starts the agent in the checkout, hands the window each line the
//! agent writes, and writes the window's lines to the agent. Everything else
//! about the task (what to ask, what to show, when it's done) stays in the
//! window, which shares that with the terminal.

mod keeper;
mod login_env;
mod process;
mod signal;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex, OnceLock};

use tauri::ipc::Channel;
use tauri::State;

use crate::agent_keys::{environment_for, KeyUse};

use keeper::Keeper;
pub use keeper::{run_as_keeper, KEEPER_FLAG};
pub use login_env::login_environment;
use process::{AgentEvent, AgentProcess};

/// The agents running now, by the number each was started under.
#[derive(Default)]
pub struct Agents {
    running: Mutex<HashMap<u32, Arc<AgentProcess>>>,
    last: AtomicU32,
    /// Started with the first agent, and `None` if it couldn't start.
    keeper: OnceLock<Option<Arc<Keeper>>>,
}

impl Agents {
    fn get(&self, agent: u32) -> Result<Arc<AgentProcess>, String> {
        self.running
            .lock()
            .map_err(|error| error.to_string())?
            .get(&agent)
            .cloned()
            .ok_or_else(|| "That agent has already stopped.".into())
    }

    /// The keeper, which ends the agents' groups if the app goes without ending them.
    fn keeper(&self) -> Option<Arc<Keeper>> {
        self.keeper
            .get_or_init(|| Keeper::start().ok().map(Arc::new))
            .clone()
    }

    /// Stops every agent, as the app closes, so none outlives it.
    pub fn stop_all(&self) {
        if let Ok(mut running) = self.running.lock() {
            running.drain().for_each(|(_, agent)| agent.stop());
        }
    }
}

/// Starts `launch` in the checkout at `cwd`, with the environment the
/// person's own terminal would give it, and says the number to reach it by.
/// What it writes, and how it ends, come back on `on_event`. One given a
/// `key` of the person's to use starts with it, or not at all.
#[tauri::command]
pub async fn start_agent(
    agents: State<'_, Agents>,
    launch: Vec<String>,
    cwd: String,
    key: Option<KeyUse>,
    on_event: Channel<AgentEvent>,
) -> Result<u32, String> {
    let cwd = PathBuf::from(cwd);

    if !cwd.is_dir() {
        return Err("The checkout isn't there any more.".into());
    }

    let keeper = agents.keeper();
    // Asking the login shell the first time can take a moment.
    let process = tauri::async_runtime::spawn_blocking(move || {
        let environment = environment_for(key.as_ref())?;

        AgentProcess::start(&launch, &cwd, &environment, keeper, move |event| {
            // The window has gone if this fails, and stops the agent as it goes.
            let _ = on_event.send(event);
        })
    })
    .await
    .map_err(|error| error.to_string())?
    .map_err(|error| format!("The agent couldn't start ({error})"))?;
    let agent = agents.last.fetch_add(1, Ordering::SeqCst) + 1;

    agents
        .running
        .lock()
        .map_err(|error| error.to_string())?
        .insert(agent, Arc::new(process));

    Ok(agent)
}

/// Writes one message to the agent.
#[tauri::command]
pub fn send_to_agent(agents: State<'_, Agents>, agent: u32, line: String) -> Result<(), String> {
    agents
        .get(agent)?
        .send(&line)
        .map_err(|error| error.to_string())
}

/// Stops the agent and forgets it. Stopping one that has already gone does nothing.
#[tauri::command]
pub fn stop_agent(agents: State<'_, Agents>, agent: u32) -> Result<(), String> {
    let stopped = agents
        .running
        .lock()
        .map_err(|error| error.to_string())?
        .remove(&agent);

    if let Some(process) = stopped {
        process.stop();
    }

    Ok(())
}
