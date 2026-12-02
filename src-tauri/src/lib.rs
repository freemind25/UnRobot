mod commands;
mod document;

use commands::{read_document, batch_read_documents, scan_directory, save_document};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_document,
            batch_read_documents,
            scan_directory,
            save_document,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}