//! The window's door for the bridge an agent starts to reach the crib's
//! tools: a listener on this computer only, which lets in a connection that
//! says the token and passes each line it sends on, and the window's lines
//! back to it.

use std::collections::HashMap;
use std::io::{self, BufRead, BufReader, Write};
use std::net::{Shutdown, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;

/// How long a connection gets to say the token before it's turned away.
const KNOCK: Duration = Duration::from_secs(5);

/// What the window hears from the agents connected to the crib's tools.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ToolsEvent {
    /// An agent's bridge said the token, and is let in.
    Open { connection: u32 },
    /// A line it sent, which is one MCP message.
    Line { connection: u32, line: String },
    /// It has gone.
    Close { connection: u32 },
}

/// The agents' connections, by the number each was let in under.
type Connections = Arc<Mutex<HashMap<u32, TcpStream>>>;

/// A listener for the crib's tools, until it's closed or dropped.
pub struct Door {
    port: u16,
    token: String,
    closed: Arc<AtomicBool>,
    connections: Connections,
}

/// A one-off secret, so nothing else on the computer can use the tools.
fn new_token() -> io::Result<String> {
    let mut bytes = [0u8; 32];

    getrandom::fill(&mut bytes).map_err(|error| io::Error::other(error.to_string()))?;

    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// Whether `said` is `token`, taking as long whichever byte differs.
fn is_token(said: &str, token: &str) -> bool {
    said.len() == token.len()
        && said
            .bytes()
            .zip(token.bytes())
            .fold(0, |differs, (a, b)| differs | (a ^ b))
            == 0
}

/// The first line `reader` gives, without its line ending, if it gives one.
fn read_line(reader: &mut impl BufRead) -> Option<String> {
    let mut line = Vec::new();

    match reader.read_until(b'\n', &mut line) {
        Ok(0) | Err(_) => None,
        Ok(_) => Some(
            String::from_utf8_lossy(&line)
                .trim_end_matches(['\r', '\n'])
                .to_owned(),
        ),
    }
}

/// Lets `stream` in if it says the token first, then passes on what it sends until it goes.
fn serve(
    stream: TcpStream,
    token: &str,
    connection: u32,
    door: (&AtomicBool, &Connections),
    on_event: &(impl Fn(ToolsEvent) + Send + Sync),
) {
    let (closed, connections) = door;
    let Ok(writer) = stream.try_clone() else {
        return;
    };
    let mut reader = BufReader::new(stream);

    let _ = reader.get_ref().set_read_timeout(Some(KNOCK));

    if !read_line(&mut reader).is_some_and(|said| is_token(&said, token)) {
        let _ = writer.shutdown(Shutdown::Both);
        return;
    }

    let _ = reader.get_ref().set_read_timeout(None);

    // Checked as it's let in, so a door closing meanwhile still hangs up on it.
    match connections.lock() {
        Ok(mut open) if !closed.load(Ordering::SeqCst) => {
            open.insert(connection, writer);
        }
        _ => {
            let _ = writer.shutdown(Shutdown::Both);
            return;
        }
    }

    on_event(ToolsEvent::Open { connection });

    while let Some(line) = read_line(&mut reader) {
        if !line.trim().is_empty() {
            on_event(ToolsEvent::Line { connection, line });
        }
    }

    if let Ok(mut open) = connections.lock() {
        open.remove(&connection);
    }

    on_event(ToolsEvent::Close { connection });
}

impl Door {
    /// Starts listening on this computer only, on a port the system picks,
    /// telling `on_event` of every agent that comes and goes and what it says.
    pub fn open(on_event: impl Fn(ToolsEvent) + Send + Sync + 'static) -> io::Result<Self> {
        let listener = TcpListener::bind(("127.0.0.1", 0))?;
        let port = listener.local_addr()?.port();
        let token = new_token()?;
        let closed = Arc::new(AtomicBool::new(false));
        let connections: Connections = Arc::default();
        let on_event = Arc::new(on_event);
        let door = Self {
            port,
            token: token.clone(),
            closed: Arc::clone(&closed),
            connections: Arc::clone(&connections),
        };

        std::thread::spawn(move || {
            let last = AtomicU32::new(0);

            for stream in listener.incoming() {
                if closed.load(Ordering::SeqCst) {
                    return;
                }

                let Ok(stream) = stream else {
                    continue;
                };
                let connection = last.fetch_add(1, Ordering::SeqCst) + 1;
                let (token, closed, connections, on_event) = (
                    token.clone(),
                    Arc::clone(&closed),
                    Arc::clone(&connections),
                    Arc::clone(&on_event),
                );

                std::thread::spawn(move || {
                    let door = (closed.as_ref(), &connections);

                    serve(stream, &token, connection, door, on_event.as_ref());
                });
            }
        });

        Ok(door)
    }

    pub fn port(&self) -> u16 {
        self.port
    }

    pub fn token(&self) -> &str {
        &self.token
    }

    /// Writes one line to the agent connected as `connection`.
    pub fn send(&self, connection: u32, line: &str) -> io::Result<()> {
        let open = self
            .connections
            .lock()
            .map_err(|error| io::Error::other(error.to_string()))?;
        let mut stream = open
            .get(&connection)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotConnected, "That agent has gone."))?;

        stream.write_all(format!("{line}\n").as_bytes())
    }

    /// Stops listening, and hangs up on every agent still connected.
    pub fn close(&self) {
        if self.closed.swap(true, Ordering::SeqCst) {
            return;
        }

        // The listener waits for a connection, so one more wakes it to see it's closed.
        let _ = TcpStream::connect(("127.0.0.1", self.port));

        if let Ok(mut open) = self.connections.lock() {
            open.drain().for_each(|(_, stream)| {
                let _ = stream.shutdown(Shutdown::Both);
            });
        }
    }
}

impl Drop for Door {
    fn drop(&mut self) {
        self.close();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;

    fn open() -> (Door, mpsc::Receiver<ToolsEvent>) {
        let (sender, events) = mpsc::channel();
        let sender = Mutex::new(sender);
        let door = Door::open(move |event| {
            let _ = sender.lock().unwrap().send(event);
        })
        .unwrap();

        (door, events)
    }

    fn next(events: &mpsc::Receiver<ToolsEvent>) -> ToolsEvent {
        events
            .recv_timeout(Duration::from_secs(5))
            .expect("the door says something")
    }

    fn knock(door: &Door, said: &str) -> TcpStream {
        let mut stream = TcpStream::connect(("127.0.0.1", door.port())).unwrap();

        stream.write_all(format!("{said}\n").as_bytes()).unwrap();
        stream
    }

    #[test]
    fn passes_on_what_an_agent_says_once_it_says_the_token() {
        let (door, events) = open();
        let mut agent = knock(&door, door.token());

        agent.write_all(b"{\"jsonrpc\":\"2.0\"}\n").unwrap();

        assert_eq!(next(&events), ToolsEvent::Open { connection: 1 });
        assert_eq!(
            next(&events),
            ToolsEvent::Line {
                connection: 1,
                line: r#"{"jsonrpc":"2.0"}"#.into()
            }
        );

        door.send(1, r#"{"result":{}}"#).unwrap();

        let mut reader = BufReader::new(agent.try_clone().unwrap());

        assert_eq!(read_line(&mut reader).as_deref(), Some(r#"{"result":{}}"#));

        agent.shutdown(Shutdown::Both).unwrap();

        assert_eq!(next(&events), ToolsEvent::Close { connection: 1 });
        assert!(door.send(1, "anything").is_err());
    }

    #[test]
    fn turns_away_a_connection_without_the_token() {
        let (door, events) = open();
        let mut stranger = knock(&door, "not-the-token");

        // Turned away already, it may not get to say more.
        let _ = stranger.write_all(b"{\"jsonrpc\":\"2.0\"}\n");

        let mut heard = Vec::new();
        let _ = std::io::Read::read_to_end(&mut stranger, &mut heard);

        assert!(heard.is_empty());
        assert!(events.recv_timeout(Duration::from_millis(200)).is_err());
    }

    #[test]
    fn hangs_up_on_everyone_once_closed() {
        let (door, events) = open();
        let agent = knock(&door, door.token());

        assert_eq!(next(&events), ToolsEvent::Open { connection: 1 });

        door.close();

        let mut reader = BufReader::new(agent);

        assert_eq!(read_line(&mut reader), None);
        assert_eq!(next(&events), ToolsEvent::Close { connection: 1 });

        // Nobody new is let in, even with the token.
        if let Ok(mut late) = TcpStream::connect(("127.0.0.1", door.port())) {
            let _ = late.write_all(format!("{}\n", door.token()).as_bytes());
        }

        assert!(events.recv_timeout(Duration::from_millis(200)).is_err());
    }

    #[test]
    fn knows_the_token_only_whole() {
        assert!(is_token("abc", "abc"));
        assert!(!is_token("abd", "abc"));
        assert!(!is_token("ab", "abc"));
    }
}
