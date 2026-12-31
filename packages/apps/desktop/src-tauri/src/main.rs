#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod agent_keys;
mod agent_turns;
mod agents;
mod checkouts;
mod crib_tools;
mod files;
mod git;
mod outside_links;
mod plugin_logins;
mod plugin_sign_in;
mod sign_in;
mod spending;

use tauri::{Manager, RunEvent, WebviewWindowBuilder};

fn main() {
    // The same program keeps watch over the agents, so it needs nothing else installed.
    if std::env::args().nth(1).as_deref() == Some(agents::KEEPER_FLAG) {
        agents::run_as_keeper();
    }

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        // Lends the window the web's notifications, which the meadow tells of waiting critters with.
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_http::init())
        .manage(sign_in::SignIns::default())
        .manage(agents::Agents::default())
        .manage(crib_tools::CribTools::default())
        .invoke_handler(tauri::generate_handler![
            sign_in::sign_in_through_browser,
            sign_in::reopen_browser_sign_in,
            agents::start_agent,
            agents::send_to_agent,
            agents::stop_agent,
            crib_tools::open_crib_tools,
            crib_tools::send_to_crib_tools,
            crib_tools::close_crib_tools,
            checkouts::this_machine,
            checkouts::choose_checkout,
            checkouts::chat_folder,
            checkouts::worktrees_folder,
            files::path_exists,
            files::read_text,
            files::copy_path,
            files::same_file,
            files::remove_file,
            git::run_gh,
            plugin_logins::read_plugin_logins,
            plugin_logins::write_plugin_logins,
            plugin_sign_in::listen_for_plugin_sign_in,
            git::run_git,
            agent_keys::list_agent_keys,
            agent_keys::save_agent_keys,
            agent_turns::take_agent_turn,
            agent_turns::give_agent_turn,
            agent_turns::agents_at_once,
            agent_turns::set_agents_at_once,
            spending::add_spending,
            spending::read_spending,
        ])
        .setup(|app| {
            // Asked for now, so the first agent doesn't wait on the person's shell.
            std::thread::spawn(|| {
                agents::login_environment();
            });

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
        .build(tauri::generate_context!())
        .expect("failed to build PunkTown desktop app");

    app.run(|app, event| {
        // An agent leads a process group of its own, so it wouldn't end with the app.
        if let RunEvent::Exit = event {
            app.state::<agents::Agents>().stop_all();
            app.state::<crib_tools::CribTools>().close_all();
        }
    });
}
