//! The desktop app's ear on this computer, waiting for the browser to post
//! back Google's ID token.

use std::io::Read;
use std::time::{Duration, Instant};

use tiny_http::{Header, Request, Response, Server};

use super::callback::{page, read_callback, Callback, Expected, LARGEST_BODY, SIGNED_IN};

/// Why waiting for a sign-in ended without a token.
#[derive(Debug, PartialEq, Eq)]
pub enum Ended {
    /// Nobody came back before the deadline.
    TimedOut,
    /// Another sign-in started, or the listener was stopped.
    Stopped,
}

impl std::fmt::Display for Ended {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            Self::TimedOut => "Signing in took too long.",
            Self::Stopped => "Signing in was stopped.",
        })
    }
}

/// Starts listening on this computer only, on a port the system picks.
pub fn listen() -> Result<Server, String> {
    Server::http("127.0.0.1:0").map_err(|error| error.to_string())
}

/// The port `server` listens on.
pub fn port_of(server: &Server) -> Option<u16> {
    server.server_addr().to_ip().map(|address| address.port())
}

/// Answers every request to `server` until one carries the token, `wait` has
/// passed, or the server is unblocked. Requests that aren't the sign-in are
/// answered and ignored, so a stray visit can't end it early.
pub fn wait_for_token(
    server: &Server,
    expected: &Expected,
    wait: Duration,
) -> Result<String, Ended> {
    let deadline = Instant::now() + wait;

    loop {
        let left = deadline.saturating_duration_since(Instant::now());

        match server.recv_timeout(left) {
            Ok(Some(request)) => {
                if let Some(token) = answer(request, expected) {
                    return Ok(token);
                }
            }
            // An unblocked server also answers `None`, before its deadline.
            Ok(None) if Instant::now() >= deadline => return Err(Ended::TimedOut),
            Ok(None) | Err(_) => return Err(Ended::Stopped),
        }
    }
}

/// Judges one request and answers the browser, handing back the token if it
/// was the sign-in.
fn answer(mut request: Request, expected: &Expected) -> Option<String> {
    let mut body = Vec::new();
    // One byte past the limit is enough to know a body is too large.
    let read = request
        .as_reader()
        .take(LARGEST_BODY as u64 + 1)
        .read_to_end(&mut body);
    let method = request.method().as_str().to_string();
    let path = request.url().to_string();
    let origin = request
        .headers()
        .iter()
        .find(|header| header.field.equiv("Origin"))
        .map(|header| header.value.as_str().to_string());

    let outcome = match read {
        Ok(_) => read_callback(
            &Callback {
                method: &method,
                path: &path,
                origin: origin.as_deref(),
                body: &body,
            },
            expected,
        ),
        Err(_) => Err(super::callback::Refusal::TooLarge),
    };
    let (status, message) = match &outcome {
        Ok(_) => (200, SIGNED_IN),
        Err(refusal) => refusal.answer(),
    };
    let content_type = Header::from_bytes("Content-Type", "text/html; charset=utf-8")
        .expect("a fixed header is well formed");
    // The browser tab has nothing more to do once it's answered.
    let _ = request.respond(
        Response::from_string(page(message))
            .with_status_code(status)
            .with_header(content_type),
    );

    outcome.ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::net::TcpStream;
    use std::sync::Arc;
    use std::thread;

    const EXPECTED: Expected = Expected {
        web_origin: "https://cribbit-app.web.app",
        state: "c0ffee-c0ffee-c0ffee",
    };

    /// Sends a raw request to the listener and reads its whole answer.
    fn send(port: u16, request: &str) -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        let mut answer = String::new();

        stream.write_all(request.as_bytes()).unwrap();
        stream.read_to_string(&mut answer).unwrap();

        answer
    }

    fn post(origin: &str, body: &str) -> String {
        format!(
            "POST /callback HTTP/1.1\r\nHost: 127.0.0.1\r\nOrigin: {origin}\r\n\
             Content-Type: application/x-www-form-urlencoded\r\nContent-Length: {}\r\n\
             Connection: close\r\n\r\n{body}",
            body.len(),
        )
    }

    #[test]
    fn answers_strays_and_hands_back_the_token_from_the_web_app() {
        let server = listen().unwrap();
        let port = port_of(&server).unwrap();
        let waiting =
            thread::spawn(move || wait_for_token(&server, &EXPECTED, Duration::from_secs(5)));

        let stray = send(
            port,
            "GET / HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
        );
        let forged = send(
            port,
            &post(
                "https://elsewhere.example",
                "state=c0ffee-c0ffee-c0ffee&idToken=t",
            ),
        );
        let signed_in = send(
            port,
            &post(
                "https://cribbit-app.web.app",
                "state=c0ffee-c0ffee-c0ffee&idToken=google.id.token",
            ),
        );

        assert!(stray.starts_with("HTTP/1.1 404"));
        assert!(forged.starts_with("HTTP/1.1 400"));
        assert!(forged.contains("didn't come from the PunkTown app"));
        assert!(signed_in.starts_with("HTTP/1.1 200"));
        assert!(signed_in.contains(SIGNED_IN));
        assert_eq!(waiting.join().unwrap(), Ok("google.id.token".to_string()));
    }

    #[test]
    fn gives_up_at_the_deadline_or_when_stopped() {
        let server = listen().unwrap();

        assert_eq!(
            wait_for_token(&server, &EXPECTED, Duration::from_millis(50)),
            Err(Ended::TimedOut),
        );

        let server = Arc::new(listen().unwrap());
        let waiting = {
            let server = Arc::clone(&server);
            thread::spawn(move || wait_for_token(&server, &EXPECTED, Duration::from_secs(5)))
        };

        thread::sleep(Duration::from_millis(50));
        server.unblock();

        assert_eq!(waiting.join().unwrap(), Err(Ended::Stopped));
    }
}
