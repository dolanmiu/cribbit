#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod outside_links;
mod sign_in;

use tauri::WebviewWindowBuilder;

fn main() {
    tauri::Builder::default()
        .manage(sign_in::SignIns::default())
        .invoke_handler(tauri::generate_handler![
            sign_in::sign_in_through_browser,
            sign_in::reopen_browser_sign_in,
        ])
        .setup(|app| {
            // The window is described in tauri.conf.json but made here, since only
            // code can say what happens to a link that asks for a new window.
            let config = app
                .config()
                .app
                .windows
                .first()
                .cloned()
                .ok_or("tauri.conf.json describes no window")?;

            WebviewWindowBuilder::from_config(app.handle(), &config)?
                .on_new_window(|url, _features| outside_links::hand_to_browser(url))
                .build()?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("failed to run Cribbit desktop app");
}
