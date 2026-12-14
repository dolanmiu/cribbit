//! The crib's tools for the agents behind this computer's checkouts.
//!
//! The window hosts the tools itself, as the terminal does, so they use its
//! sign-in and its connection to the crib. An agent reaches them through a
//! small bridge it starts over stdio, which every agent can, and the bridge
//! connects here. This side only lets the bridge in and passes its lines to
//! the window and back; everything else about the tools stays in the window,
//! which shares them with the terminal.

mod door;
mod node;

use std::collections::HashMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::State;

use crate::agents::login_environment;
use door::{Door, ToolsEvent};
use node::find_node;

/// The doors open now, by the number each was opened under.
#[derive(Default)]
pub struct CribTools {
    open: Mutex<HashMap<u32, Door>>,
    last: AtomicU32,
}

impl CribTools {
    /// Closes every door, as the app closes.
    pub fn close_all(&self) {
        if let Ok(mut open) = self.open.lock() {
            open.drain().for_each(|(_, door)| door.close());
        }
    }
}

/// A door the window opened, and what the agent's bridge needs to reach it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedDoor {
    door: u32,
    port: u16,
    token: String,
    /// The Node that runs the bridge.
    node: String,
}

/// Opens a door for the bridges of one checkout's agents, and says how to
/// reach it. Each agent that comes and goes, and each line it sends, comes
/// back on `on_event`.
#[tauri::command]
pub async fn open_crib_tools(
    tools: State<'_, CribTools>,
    on_event: Channel<ToolsEvent>,
) -> Result<OpenedDoor, String> {
    // Asking the login shell the first time can take a moment.
    let node = tauri::async_runtime::spawn_blocking(|| find_node(login_environment()))
        .await
        .map_err(|error| error.to_string())?
        .ok_or("Node isn't on your PATH, so agents can't reach the crib's tools.")?;
    let opened = Door::open(move |event| {
        // The window has gone if this fails, and closes the door as it goes.
        let _ = on_event.send(event);
    })
    .map_err(|error| format!("The crib's tools couldn't open ({error})"))?;
    let door = tools.last.fetch_add(1, Ordering::SeqCst) + 1;
    let reply = OpenedDoor {
        door,
        port: opened.port(),
        token: opened.token().to_owned(),
        node: node.to_string_lossy().into_owned(),
    };

    tools
        .open
        .lock()
        .map_err(|error| error.to_string())?
        .insert(door, opened);

    Ok(reply)
}

/// Writes one line to an agent connected through `door`.
#[tauri::command]
pub fn send_to_crib_tools(
    tools: State<'_, CribTools>,
    door: u32,
    connection: u32,
    line: String,
) -> Result<(), String> {
    tools
        .open
        .lock()
        .map_err(|error| error.to_string())?
        .get(&door)
        .ok_or("That door has closed.")?
        .send(connection, &line)
        .map_err(|error| error.to_string())
}

/// Closes `door`, hanging up on every agent connected through it. Closing
/// one already closed does nothing.
#[tauri::command]
pub fn close_crib_tools(tools: State<'_, CribTools>, door: u32) -> Result<(), String> {
    let closed = tools
        .open
        .lock()
        .map_err(|error| error.to_string())?
        .remove(&door);

    if let Some(door) = closed {
        door.close();
    }

    Ok(())
}
