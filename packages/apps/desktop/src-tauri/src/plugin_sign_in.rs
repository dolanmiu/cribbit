//! Signing in to one of the crib's plugins from the desktop app.
//!
//! A plugin signs people in as MCP's sign-in works: the window registers
//! with the plugin's sign-in server and sends the person to sign in in their
//! browser, which comes back to an address on this computer with a code to
//! trade for tokens. A web view can't listen for that, so this side does,
//! on `127.0.0.1` only, and hands the window what came back.

use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::ipc::Channel;
use tiny_http::{Header, Request, Response, Server};
use url::Url;

use crate::sign_in::{page, same_code};

/// How long a sign-in waits for the browser before giving up, as the terminal's does.
const WAIT: Duration = Duration::from_secs(5 * 60);

/// What came of waiting for the browser, as the window hears it.
#[derive(Debug, PartialEq, Eq, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Returned {
    /// The plugin's sign-in page came back with a code to trade for tokens.
    SignedIn { code: String, iss: Option<String> },
    /// The plugin turned signing in down, or sent nothing to trade.
    Refused { why: String },
    /// Nobody came back in time.
    TimedOut,
}

const SIGNED_IN: &str = "You're signed in. Head back to the PunkTown app.";
const NOT_OURS: &str = "This sign-in didn't come from the PunkTown app.";
const NOT_THROUGH: &str = "Signing in didn't go through. Head back to the PunkTown app.";

/// Listens for the browser coming back from a plugin's sign-in carrying
/// `state`, and tells `on_back` what it brought, once. It answers with the
/// port, for the address the sign-in server sends the browser back to:
/// `http://127.0.0.1:<port>/callback`.
#[tauri::command]
pub fn listen_for_plugin_sign_in(state: String, on_back: Channel<Returned>) -> Result<u16, String> {
    let server = Server::http("127.0.0.1:0").map_err(|error| error.to_string())?;
    let port = server
        .server_addr()
        .to_ip()
        .map(|address| address.port())
        .ok_or("The listener has no port.")?;

    thread::spawn(move || {
        // A window that has gone hears nothing, which is no matter.
        let _ = on_back.send(wait_for_return(&server, &state, WAIT));
    });

    Ok(port)
}

/// Answers every request until one comes back with `state`, or `wait` passes.
/// Anything else is answered and ignored, so a stray visit can't end it.
fn wait_for_return(server: &Server, state: &str, wait: Duration) -> Returned {
    let deadline = Instant::now() + wait;

    loop {
        let left = deadline.saturating_duration_since(Instant::now());

        match server.recv_timeout(left) {
            Ok(Some(request)) => {
                if let Some(returned) = answer(request, state) {
                    return returned;
                }
            }
            _ if Instant::now() < deadline => {}
            _ => return Returned::TimedOut,
        }
    }
}

/// What a request brought back, judged against `state`, and the page and
/// status the browser is answered with.
fn judge(method: &str, path: &str, state: &str) -> (u16, &'static str, Option<Returned>) {
    let Ok(at) = Url::parse(&format!("http://127.0.0.1{path}")) else {
        return (404, "Nothing here.", None);
    };

    if method != "GET" || at.path() != "/callback" {
        return (404, "Nothing here.", None);
    }

    let given = |name: &str| {
        at.query_pairs()
            .find(|(key, _)| key == name)
            .map(|(_, value)| value.into_owned())
    };

    if !same_code(&given("state").unwrap_or_default(), state) {
        return (400, NOT_OURS, None);
    }

    match (given("error"), given("code")) {
        (None, Some(code)) if !code.is_empty() => (
            200,
            SIGNED_IN,
            Some(Returned::SignedIn {
                code,
                iss: given("iss"),
            }),
        ),
        (error, _) => (
            400,
            NOT_THROUGH,
            Some(Returned::Refused {
                why: error.unwrap_or_else(|| "no code came back".into()),
            }),
        ),
    }
}

fn answer(request: Request, state: &str) -> Option<Returned> {
    let (status, message, returned) = judge(request.method().as_str(), request.url(), state);
    let content_type = Header::from_bytes("Content-Type", "text/html; charset=utf-8")
        .expect("a fixed header is well formed");

    // The browser tab has nothing more to do once it's answered.
    let _ = request.respond(
        Response::from_string(page(message))
            .with_status_code(status)
            .with_header(content_type),
    );

    returned
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpStream;

    const STATE: &str = "c0ffee-c0ffee-c0ffee";

    fn get(port: u16, path: &str) -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        let mut answer = String::new();

        write!(
            stream,
            "GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"
        )
        .unwrap();
        stream.read_to_string(&mut answer).unwrap();

        answer
    }

    #[test]
    fn answers_strays_and_hands_back_the_code_that_came_with_its_state() {
        let server = Server::http("127.0.0.1:0").unwrap();
        let port = server.server_addr().to_ip().unwrap().port();
        let waiting =
            thread::spawn(move || wait_for_return(&server, STATE, Duration::from_secs(5)));

        let stray = get(port, "/");
        let forged = get(port, "/callback?state=someone-else&code=theirs");
        let signed_in = get(
            port,
            &format!(
                "/callback?state={STATE}&code=c0de&iss={}",
                "https://auth.example.com"
                    .replace(':', "%3A")
                    .replace('/', "%2F"),
            ),
        );

        assert!(stray.starts_with("HTTP/1.1 404"));
        assert!(forged.starts_with("HTTP/1.1 400"));
        assert!(forged.contains(NOT_OURS));
        assert!(signed_in.starts_with("HTTP/1.1 200"));
        assert_eq!(
            waiting.join().unwrap(),
            Returned::SignedIn {
                code: "c0de".into(),
                iss: Some("https://auth.example.com".into()),
            },
        );
    }

    #[test]
    fn says_when_the_plugin_turned_signing_in_down() {
        assert_eq!(
            judge(
                "GET",
                &format!("/callback?state={STATE}&error=access_denied"),
                STATE
            ),
            (
                400,
                NOT_THROUGH,
                Some(Returned::Refused {
                    why: "access_denied".into()
                }),
            ),
        );
        assert_eq!(
            judge("GET", &format!("/callback?state={STATE}&code="), STATE).2,
            Some(Returned::Refused {
                why: "no code came back".into()
            }),
        );
        assert_eq!(judge("POST", "/callback", STATE).0, 404);
    }

    #[test]
    fn gives_up_at_the_deadline() {
        let server = Server::http("127.0.0.1:0").unwrap();

        assert_eq!(
            wait_for_return(&server, STATE, Duration::from_millis(50)),
            Returned::TimedOut,
        );
    }
}
