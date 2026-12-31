//! What the browser posts back to the desktop app once someone has signed in,
//! and whether to believe it.

use url::form_urlencoded;

/// The most a form carrying a state code and an ID token could need.
pub const LARGEST_BODY: usize = 16 * 1024;

/// Why a request to the listener was turned away.
#[derive(Debug, PartialEq, Eq)]
pub enum Refusal {
    /// Anything but a post to `/callback`.
    NotFound,
    /// A post without the web app's origin, the right code, or a token.
    NotFromTheApp,
    /// A body larger than any real sign-in needs.
    TooLarge,
}

impl Refusal {
    /// What the browser tab shows, and the status it comes with.
    pub fn answer(&self) -> (u16, &'static str) {
        match self {
            Self::NotFound => (404, "Nothing here."),
            Self::NotFromTheApp => (400, "This sign-in didn't come from the PunkTown app."),
            Self::TooLarge => (400, "That didn't go through. Try again."),
        }
    }
}

/// What the browser tab shows once the desktop app has the token.
pub const SIGNED_IN: &str = "You're signed in. Head back to the PunkTown app.";

/// The parts of a request the listener judges it by.
pub struct Callback<'a> {
    pub method: &'a str,
    pub path: &'a str,
    pub origin: Option<&'a str>,
    pub body: &'a [u8],
}

/// What a sign-in was started with: where the web app is, and the one-off code.
pub struct Expected<'a> {
    pub web_origin: &'a str,
    pub state: &'a str,
}

/// A one-off code for one sign-in: 24 random bytes, written in hex.
pub fn new_code() -> Result<String, getrandom::Error> {
    let mut bytes = [0u8; 24];

    getrandom::fill(&mut bytes)?;

    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// Whether `given` is the code a sign-in was started with, compared in
/// constant time so how long it takes says nothing about how close it was.
pub fn same_code(given: &str, expected: &str) -> bool {
    let (a, b) = (given.as_bytes(), expected.as_bytes());

    a.len() == b.len() && a.iter().zip(b).fold(0u8, |diff, (x, y)| diff | (x ^ y)) == 0
}

/// Google's ID token from a post the web app's connect page made, or why the
/// request was turned away.
///
/// Only a post from the web app's own origin, carrying the code this sign-in
/// was started with, is believed. Another page, or another program on this
/// computer, can't sign the desktop app in as someone else, since neither can
/// know the code.
pub fn read_callback(request: &Callback, expected: &Expected) -> Result<String, Refusal> {
    if request.method != "POST" || request.path != "/callback" {
        return Err(Refusal::NotFound);
    }

    if request.body.len() > LARGEST_BODY {
        return Err(Refusal::TooLarge);
    }

    let mut state = String::new();
    let mut token = String::new();

    for (name, value) in form_urlencoded::parse(request.body) {
        match name.as_ref() {
            "state" => state = value.into_owned(),
            "idToken" => token = value.into_owned(),
            _ => {}
        }
    }

    if request.origin != Some(expected.web_origin)
        || !same_code(&state, expected.state)
        || token.is_empty()
    {
        return Err(Refusal::NotFromTheApp);
    }

    Ok(token)
}

// CSS spells it the American way. cspell:words color
/// A plain page for the browser tab a sign-in comes back to, in the meadow's
/// colours. The message is always the app's own words, never anything from
/// the request, so the page can't be made to show someone else's.
pub fn page(message: &str) -> String {
    format!(
        "<!doctype html><meta charset=\"utf-8\"><title>PunkTown</title>\
         <body style=\"font-family:system-ui;background:#eef3e6;color:#2f4a3a;display:grid;place-items:center;min-height:90vh\">\
         <p style=\"font-size:1.25rem\">{message}</p>"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const EXPECTED: Expected = Expected {
        web_origin: "https://cribbit-app.web.app",
        state: "a1b2c3-a1b2c3-a1b2c3",
    };

    fn post<'a>(origin: Option<&'a str>, body: &'a [u8]) -> Callback<'a> {
        Callback {
            method: "POST",
            path: "/callback",
            origin,
            body,
        }
    }

    #[test]
    fn takes_the_token_from_the_web_app_with_the_right_code() {
        let body = b"state=a1b2c3-a1b2c3-a1b2c3&idToken=google.id.token";

        assert_eq!(
            read_callback(&post(Some("https://cribbit-app.web.app"), body), &EXPECTED),
            Ok("google.id.token".to_string()),
        );
    }

    #[test]
    fn turns_away_anything_but_a_post_to_the_callback() {
        let body = b"state=a1b2c3-a1b2c3-a1b2c3&idToken=t";
        let origin = Some("https://cribbit-app.web.app");

        for (method, path) in [
            ("GET", "/callback"),
            ("POST", "/"),
            ("POST", "/callback?x=1"),
        ] {
            let request = Callback {
                method,
                path,
                origin,
                body,
            };

            assert_eq!(read_callback(&request, &EXPECTED), Err(Refusal::NotFound));
        }
    }

    #[test]
    fn turns_away_another_origin_a_wrong_code_or_no_token() {
        let cases: [(Option<&str>, &[u8]); 5] = [
            (
                Some("https://elsewhere.example"),
                b"state=a1b2c3-a1b2c3-a1b2c3&idToken=t",
            ),
            (None, b"state=a1b2c3-a1b2c3-a1b2c3&idToken=t"),
            (
                Some("https://cribbit-app.web.app"),
                b"state=a1b2c3-a1b2c3-c0fffe&idToken=t",
            ),
            (
                Some("https://cribbit-app.web.app"),
                b"state=a1b2c3&idToken=t",
            ),
            (
                Some("https://cribbit-app.web.app"),
                b"state=a1b2c3-a1b2c3-a1b2c3&idToken=",
            ),
        ];

        for (origin, body) in cases {
            assert_eq!(
                read_callback(&post(origin, body), &EXPECTED),
                Err(Refusal::NotFromTheApp)
            );
        }
    }

    #[test]
    fn turns_away_a_body_larger_than_any_sign_in() {
        let body = vec![b'a'; LARGEST_BODY + 1];

        assert_eq!(
            read_callback(&post(Some("https://cribbit-app.web.app"), &body), &EXPECTED),
            Err(Refusal::TooLarge),
        );
    }

    #[test]
    fn makes_a_fresh_code_each_time_that_the_connect_page_accepts() {
        let (first, second) = (new_code().unwrap(), new_code().unwrap());

        assert_ne!(first, second);
        assert_eq!(first.len(), 48);
        assert!(first.chars().all(|c| c.is_ascii_hexdigit()));
    }
}
