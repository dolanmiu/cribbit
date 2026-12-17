//! Signing the desktop app in through the person's own browser.
//!
//! Google turns sign-in away inside an app's own web view, so the desktop app
//! borrows the browser the way the terminal does: it listens on this computer,
//! opens the web app's connect page with the port and a one-off code, and takes
//! back Google's ID token, which its window signs in to Firebase with.

mod callback;
mod listener;

use std::sync::{Arc, Mutex};
use std::time::Duration;

use tauri::{State, WebviewWindow};
use tiny_http::Server;
use url::Url;

use callback::{new_code, Expected};

/// The page a browser is answered with, and the careful check of a one-off
/// code, which a plugin's sign-in uses too.
pub(crate) use callback::{page, same_code};

/// How long a sign-in waits for the browser before giving up.
const WAIT: Duration = Duration::from_secs(10 * 60);

/// A sign-in waiting on the browser: its listener, and the page it opened.
struct Attempt {
    server: Arc<Server>,
    page: Url,
}

/// The sign-in under way, if one is, so pressing the button again can reopen
/// its page rather than leave the person waiting on a tab they closed.
#[derive(Default)]
pub struct SignIns(Mutex<Option<Attempt>>);

/// The web app's connect page, asking it to sign the desktop app in on `port`.
fn connect_page(web_url: &Url, port: u16, state: &str) -> Result<Url, String> {
    let mut page = web_url
        .join("/connect")
        .map_err(|error| error.to_string())?;

    page.query_pairs_mut()
        .append_pair("port", &port.to_string())
        .append_pair("state", state)
        .append_pair("app", "desktop");

    Ok(page)
}

fn open_in_browser(page: &Url) -> Result<(), String> {
    tauri_plugin_opener::open_url(page.as_str(), None::<&str>).map_err(|error| error.to_string())
}

/// Signs in through the browser and hands back Google's ID token, for the
/// window to sign in to Firebase with. `web_url` is the web app the browser
/// signs in on; the token is only believed from that origin.
///
/// Once the token is in, the window comes back to the front, so nobody is
/// left looking at a browser tab that tells them to go back.
#[tauri::command]
pub async fn sign_in_through_browser(
    window: WebviewWindow,
    sign_ins: State<'_, SignIns>,
    web_url: String,
) -> Result<String, String> {
    let web_url = Url::parse(&web_url).map_err(|error| error.to_string())?;

    if !matches!(web_url.scheme(), "http" | "https") {
        return Err("The web app has to be on the web.".into());
    }

    let server = Arc::new(listener::listen()?);
    let port = listener::port_of(&server).ok_or("The listener has no port.")?;
    let state = new_code().map_err(|error| error.to_string())?;
    let page = connect_page(&web_url, port, &state)?;

    if let Some(earlier) = sign_ins
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .replace(Attempt {
            server: Arc::clone(&server),
            page: page.clone(),
        })
    {
        earlier.server.unblock();
    }

    open_in_browser(&page)?;

    let web_origin = web_url.origin().ascii_serialization();
    let waiting = Arc::clone(&server);
    let outcome = tauri::async_runtime::spawn_blocking(move || {
        listener::wait_for_token(
            &waiting,
            &Expected {
                web_origin: &web_origin,
                state: &state,
            },
            WAIT,
        )
    })
    .await
    .map_err(|error| error.to_string())?;

    if let Ok(mut current) = sign_ins.0.lock() {
        if current
            .as_ref()
            .is_some_and(|attempt| Arc::ptr_eq(&attempt.server, &server))
        {
            *current = None;
        }
    }

    let token = outcome.map_err(|ended| ended.to_string())?;

    // Signed in either way; a window that won't come forward is only a nuisance.
    let _ = window.unminimize();
    let _ = window.set_focus();

    Ok(token)
}

/// Opens the browser again on the sign-in under way, for someone who closed
/// its tab. It does nothing if no sign-in is waiting.
#[tauri::command]
pub fn reopen_browser_sign_in(sign_ins: State<'_, SignIns>) -> Result<(), String> {
    let page = sign_ins
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .as_ref()
        .map(|attempt| attempt.page.clone());

    page.map_or(Ok(()), |page| open_in_browser(&page))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn asks_the_connect_page_for_the_desktop_app() {
        let web = Url::parse("https://cribbit-app.web.app/somewhere").unwrap();

        assert_eq!(
            connect_page(&web, 49152, "a1b2c3").unwrap().as_str(),
            "https://cribbit-app.web.app/connect?port=49152&state=a1b2c3&app=desktop",
        );
    }
}
