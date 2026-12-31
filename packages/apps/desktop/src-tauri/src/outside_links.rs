//! Links that leave PunkTown, such as a keepsake's address, open in the
//! person's browser. A web view opens no windows of its own, so without this
//! they would do nothing at all.

use tauri::webview::NewWindowResponse;
use tauri::{Runtime, Url};

/// Whether a link asking for a new window should go to the browser: only
/// addresses on the web, never a file or a custom scheme.
pub fn opens_in_browser(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
}

/// Sends a link that asked for a new window to the browser, and never opens
/// one in the app.
pub fn hand_to_browser<R: Runtime>(url: Url) -> NewWindowResponse<R> {
    if opens_in_browser(&url) {
        // Nothing to tell the person if the browser won't open; the link just stays put.
        let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
    }

    NewWindowResponse::Deny
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_only_web_addresses_in_the_browser() {
        let opens = |address: &str| opens_in_browser(&Url::parse(address).unwrap());

        assert!(opens("https://github.com/dolanmiu/punktown/pull/1"));
        assert!(opens("http://localhost:3000/report"));
        assert!(!opens("file:///etc/passwd"));
        assert!(!opens("javascript:alert(1)"));
        assert!(!opens("tauri://localhost/"));
    }
}
