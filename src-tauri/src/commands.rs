use tauri::{command, Manager};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use crate::document::{extract_text_from_file, DocumentText, BatchResult, FileError, walk_dir};

/// Répertoires racines autorisés pour la lecture/écriture de documents.
/// Durcissement PR S1 : les commandes ne peuvent plus accéder à tout le disque,
/// elles sont restreintes à Documents / Téléchargements / Bureau de l'utilisateur.
fn allowed_roots(app: &tauri::AppHandle) -> Vec<PathBuf> {
    let resolver = app.path();
    let mut roots = Vec::new();
    for candidate in [
        resolver.document_dir(),
        resolver.download_dir(),
        resolver.desktop_dir(),
    ] {
        if let Ok(dir) = candidate {
            roots.push(normalize_path(dir));
        }
    }
    roots
}

/// Supprime le préfixe verbatim Windows `\\?\` produit par `canonicalize`,
/// sans quoi `starts_with` échouerait face aux racines retournées par Tauri.
fn normalize_path(p: PathBuf) -> PathBuf {
    let s = p.to_string_lossy().to_string();
    let stripped = s.strip_prefix(r"\\?\").unwrap_or(&s);
    PathBuf::from(stripped)
}

/// Valide qu'un chemin fourni par le webview est bien dans une racine autorisée.
/// Canonicalise le chemin (résout les liens symboliques et les `..`) avant comparaison.
fn validate_path(app: &tauri::AppHandle, raw: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(raw);
    let canonical = normalize_path(
        path.canonicalize()
            .map_err(|e| format!("Chemin invalide ({})", e))?,
    );
    let roots = allowed_roots(app);
    if roots.iter().any(|root| canonical.starts_with(root)) {
        Ok(canonical)
    } else {
        Err(
            "Accès refusé : le chemin doit se trouver dans Documents, Téléchargements ou Bureau."
                .to_string(),
        )
    }
}

#[command]
pub async fn read_document(app: tauri::AppHandle, path: String) -> Result<DocumentText, String> {
    let path_buf = validate_path(&app, &path)?;
    if !path_buf.exists() {
        return Err(format!("File not found: {}", path));
    }

    let filename = path_buf
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown")
        .to_string();

    let text = extract_text_from_file(&path_buf)?;
    let word_count = text.split_whitespace().count();
    let char_count = text.chars().count();

    Ok(DocumentText {
        filename,
        text,
        word_count,
        char_count,
    })
}

#[command]
pub async fn batch_read_documents(
    app: tauri::AppHandle,
    paths: Vec<String>,
) -> Result<BatchResult, String> {
    let mut documents = Vec::new();
    let mut errors = Vec::new();
    let mut total_words = 0;

    for path in paths {
        let validated = match validate_path(&app, &path) {
            Ok(p) => p,
            Err(e) => {
                errors.push(FileError {
                    filename: path,
                    error: e,
                });
                continue;
            }
        };
        let filename = validated
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown")
            .to_string();

        match extract_text_from_file(&validated) {
            Ok(text) => {
                let word_count = text.split_whitespace().count();
                total_words += word_count;
                documents.push(DocumentText {
                    filename: filename.clone(),
                    text,
                    word_count,
                    char_count: 0,
                });
            }
            Err(e) => {
                errors.push(FileError {
                    filename,
                    error: e,
                });
            }
        }
    }

    Ok(BatchResult {
        total_files: documents.len() + errors.len(),
        total_words,
        documents,
        errors,
    })
}

#[command]
pub async fn scan_directory(app: tauri::AppHandle, path: String) -> Result<Vec<String>, String> {
    let dir = validate_path(&app, &path)?;
    if !dir.is_dir() {
        return Err(format!("Not a directory: {}", path));
    }

    let supported_extensions = [
        "txt", "md", "csv", "docx", "odt", "json", "xml", "html", "htm", "rtf", "tex", "log",
    ];

    let mut files = Vec::new();
    walk_dir(&dir, &supported_extensions, &mut files)
        .map_err(|e| e.to_string())?;

    Ok(files)
}

#[command]
pub async fn save_document(
    app: tauri::AppHandle,
    path: String,
    content: String,
) -> Result<(), String> {
    // Écriture restreinte aux racines autorisées ; le chemin est canonicalement
    // vérifié avant écriture (anti-traversée, anti-lecture/écriture arbitraire).
    let path_buf = validate_path(&app, &path)?;
    std::fs::write(&path_buf, &content).map_err(|e| e.to_string())
}
