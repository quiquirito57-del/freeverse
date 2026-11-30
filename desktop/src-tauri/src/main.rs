// UNTESTED SCAFFOLD: Rust is not installed in the environment this was written in.
// Starts the local Python backend (loopback only) and stops it when the window closes.
// Planned: random per-launch FREEVERSE_TOKEN shared with the frontend (backend already enforces it).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::Manager;

struct Backend(Mutex<Option<Child>>);

fn main() {
    let child = Command::new("python").args(["-m", "backend.main"]).spawn().ok();
    tauri::Builder::default()
        .manage(Backend(Mutex::new(child)))
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::Destroyed = e {
                if let Some(mut c) = w.state::<Backend>().0.lock().unwrap().take() { let _ = c.kill(); }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running FREEVERSE STUDIO");
}
