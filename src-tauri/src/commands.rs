use tauri::command;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use crate::document::{extract_text_from_file, DocumentText, BatchResult, FileError, walk_dir};

#[command]
pub async fn read_document(path: String) -> Result<DocumentText, String> {
    let path_buf = PathBuf::from(&path);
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
pub async fn batch_read_documents(paths: Vec<String>) -> Result<BatchResult, String> {
    let mut documents = Vec::new();
    let mut errors = Vec::new();
    let mut total_words = 0;

    for path in paths {
        let path_buf = PathBuf::from(&path);
        let filename = path_buf
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown")
            .to_string();

        match extract_text_from_file(&path_buf) {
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
pub async fn scan_directory(path: String) -> Result<Vec<String>, String> {
    let dir = PathBuf::from(&path);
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
pub async fn save_document(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, &content).map_err(|e| e.to_string())
}