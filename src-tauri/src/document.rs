use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::{BufReader, Read};
use zip::read::ZipArchive;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DocumentText {
    pub filename: String,
    pub text: String,
    pub word_count: usize,
    pub char_count: usize,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BatchResult {
    pub documents: Vec<DocumentText>,
    pub total_files: usize,
    pub total_words: usize,
    pub errors: Vec<FileError>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FileError {
    pub filename: String,
    pub error: String,
}

fn extract_docx_text(path: &std::path::Path) -> Result<String, String> {
    let file = File::open(path).map_err(|e| e.to_string())?;
    let reader = BufReader::new(file);
    let mut archive = ZipArchive::new(reader).map_err(|e| e.to_string())?;

    let mut xml_content = String::new();
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        if entry.name().ends_with("word/document.xml") {
            entry.read_to_string(&mut xml_content).map_err(|e| e.to_string())?;
            break;
        }
    }

    if xml_content.is_empty() {
        return Err("No word/document.xml found in .docx".to_string());
    }

    let mut text = String::new();
    let mut reader2 = quick_xml::Reader::from_str(&xml_content);
    let mut buf = Vec::new();
    loop {
        match reader2.read_event_into(&mut buf) {
            Ok(quick_xml::events::Event::Start(ref e)) | Ok(quick_xml::events::Event::Empty(ref e)) => {
                if e.local_name().as_ref() == b"t" {
                    if let Ok(quick_xml::events::Event::Text(ref t)) = reader2.read_event_into(&mut buf) {
                        let s = t.unescape().unwrap_or_default().into_owned();
                        text.push_str(&s);
                        text.push(' ');
                    }
                }
            }
            Ok(quick_xml::events::Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
    }

    Ok(text.trim().to_string())
}

fn extract_odt_text(path: &std::path::Path) -> Result<String, String> {
    let file = File::open(path).map_err(|e| e.to_string())?;
    let reader = BufReader::new(file);
    let mut archive = ZipArchive::new(reader).map_err(|e| e.to_string())?;

    let mut xml_content = String::new();
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        if entry.name().ends_with("content.xml") {
            entry.read_to_string(&mut xml_content).map_err(|e| e.to_string())?;
            break;
        }
    }

    if xml_content.is_empty() {
        return Err("No content.xml found in .odt".to_string());
    }

    let mut text = String::new();
    let mut reader = quick_xml::Reader::from_str(&xml_content);
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(quick_xml::events::Event::Start(ref e)) | Ok(quick_xml::events::Event::Empty(ref e)) => {
                let local = e.local_name();
                let name = local.as_ref();
                if name == b"p" || name == b"h" || name == b"span" || name == b"line-break" {
                    if name == b"line-break" || name == b"p" || name == b"h" {
                        text.push('\n');
                    }
                }
            }
            Ok(quick_xml::events::Event::Text(ref t)) => {
                let s = t.unescape().unwrap_or_default().into_owned();
                text.push_str(&s);
            }
            Ok(quick_xml::events::Event::End(ref e)) => {
                let local = e.local_name();
                let name = local.as_ref();
                if name == b"p" || name == b"h" {
                    text.push('\n');
                }
            }
            Ok(quick_xml::events::Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
    }

    Ok(text.trim().to_string())
}

fn extract_plain_text(path: &std::path::Path) -> Result<String, String> {
    let mut content = String::new();
    File::open(path)
        .map_err(|e| e.to_string())?
        .read_to_string(&mut content)
        .map_err(|e| e.to_string())?;
    Ok(content)
}

pub fn extract_text_from_file(path: &std::path::Path) -> Result<String, String> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "docx" => extract_docx_text(path),
        "odt" => extract_odt_text(path),
        "txt" | "md" | "csv" | "json" | "xml" | "html" | "htm" | "log" | "rtf" | "tex" => {
            extract_plain_text(path)
        }
        _ => extract_plain_text(path),
    }
}

pub fn walk_dir(
    dir: &std::path::Path,
    extensions: &[&str],
    files: &mut Vec<String>,
) -> std::io::Result<()> {
    if dir.is_dir() {
        for entry in std::fs::read_dir(dir)? {
            let entry = entry?;
            let path = entry.path();
            if path.is_dir() {
                walk_dir(&path, extensions, files)?;
            } else if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                if extensions.contains(&ext.to_lowercase().as_str()) {
                    if let Some(p) = path.to_str() {
                        files.push(p.to_string());
                    }
                }
            }
        }
    }
    Ok(())
}