mod commands;
mod document;

use commands::{read_document, batch_read_documents, scan_directory, save_document};

/// Windows : sans le runtime Microsoft Edge WebView2, Tauri panique pendant la
/// création de la fenêtre. Le binaire release n'a pas de console
/// (`windows_subsystem = "windows"`), donc l'application se ferme sans aucun
/// message. On vérifie le runtime avant le builder et on affiche une boîte de
/// dialogue native avec le lien d'installation Microsoft.
#[cfg(windows)]
mod startup_check {
    use std::ffi::OsStr;
    use std::iter;
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "user32")]
    extern "system" {
        fn MessageBoxW(
            hwnd: *mut core::ffi::c_void,
            text: *const u16,
            caption: *const u16,
            utype: u32,
        ) -> i32;
    }

    fn wide(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(iter::once(0)).collect()
    }

    fn show_error(caption: &str, message: &str) {
        let text = wide(message);
        let caption = wide(caption);
        // MB_OK | MB_ICONERROR = 0x10
        unsafe {
            MessageBoxW(std::ptr::null_mut(), text.as_ptr(), caption.as_ptr(), 0x10);
        }
    }

    pub fn show_fatal_error(message: &str) {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let dir = std::path::Path::new(&local).join("com.unrobot.desktop");
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::fs::write(dir.join("startup-error.log"), message);
        }
        show_error(
            "UnRobot — erreur de démarrage",
            &format!("UnRobot n'a pas pu démarrer :\n\n{message}"),
        );
    }

    pub fn ensure_webview_runtime() {
        if tauri::webview_version().is_ok() {
            return;
        }
        let message = "UnRobot ne peut pas démarrer : le runtime Microsoft Edge WebView2 est manquant ou endommagé.\n\n\
             Installez le runtime Evergreen depuis https://developer.microsoft.com/microsoft-edge/webview2/\n\
             puis relancez UnRobot.";
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let dir = std::path::Path::new(&local).join("com.unrobot.desktop");
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::fs::write(dir.join("startup-error.log"), "WebView2 runtime missing or damaged");
        }
        show_error("UnRobot — WebView2 requis", message);
        std::process::exit(1);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    startup_check::ensure_webview_runtime();

    let result = tauri::Builder::default()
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
        .run(tauri::generate_context!());

    if let Err(err) = result {
        #[cfg(windows)]
        startup_check::show_fatal_error(&err.to_string());
        #[cfg(not(windows))]
        eprintln!("error while running tauri application: {err}");
        std::process::exit(1);
    }
}