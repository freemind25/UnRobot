#!/usr/bin/env python3
"""
Corpus Acquisition: OpenDataLoader PDF → V3 CorpusEntry format

Uses OpenDataLoader PDF (opendataloader.org) to extract structured text
from PDF files — academic papers, technical reports, theses, etc.

OpenDataLoader provides:
  - XY-Cut++ reading order (correct multi-column layouts)
  - Bounding boxes for every element
  - Element-level JSON with semantic types (heading, paragraph, table, list, formula)
  - 0.907 overall accuracy (#1 open-source PDF parser benchmark)

This script also computes STRUCTURAL METADATA that can feed a future
modStructuralUniformity analysis module in the UnRobot LIC core.

Targets:
  S-001 (Academic):  Papers, theses, scholarly articles from PDF
  S-003 (Technical): Specs, API docs, engineering reports from PDF

Output:
  datasets/v3/S-{NNN}-opendataloader.json       (intermediate entries)
  datasets/v3/S-{NNN}-opendataloader-manifest.json (manifest)
  datasets/v3/S-{NNN}-opendataloader-structure.json  (structural metadata)

Usage:
  python fetch-pdf-opendataloader.py --corpus S-001 --input /path/to/pdfs/ --max 50
  python fetch-pdf-opendataloader.py --corpus S-003 --input /path/to/tech-pdfs/ --max 30
  python fetch-pdf-opendataloader.py --corpus S-001 --input papers/ --max 100 --language en
  python fetch-pdf-opendataloader.py --corpus S-003 --input specs/ --max 50 --min-words 200

Requirements:
  - Java 11+ (checked at startup)
  - opendataloader-pdf installed (pip install opendataloader-pdf)
  - PDF files in input directory
"""

import json
import hashlib
import re
import sys
import os
import argparse
import subprocess
import time
import glob
import shutil
import urllib.request
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from collections import Counter

BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"

# ── Structural metadata thresholds ──
# These are heuristics; a future modStructuralUniformity would use calibrated values
HEADING_UNIFORMITY_THRESHOLD = 0.3   # std/mean of heading font sizes
TABLE_RATIO_AI_SIGNAL = 0.0          # No tables = possible AI signal
MIN_PARAGRAPH_WORDS = 30             # Below this, likely a caption or label


def check_java_version() -> bool:
    """Verify Java 11+ is available (required by OpenDataLoader)."""
    try:
        result = subprocess.run(
            ["java", "-version"],
            capture_output=True, text=True, timeout=5
        )
        output = result.stderr + result.stdout
        # Extract version string like '1.8.0' or '11.0.1' or '21.0.11'
        match = re.search(r'version "(\d+)', output)
        if match:
            major = int(match.group(1))
            if major >= 11:
                print(f"  [OK] Java {major} detected")
                return True
            else:
                print(f"  [ERROR] Java {major} found — OpenDataLoader requires Java 11+")
                return False
        # OpenJDK 21+ prints: openjdk version "21.0.11"
        match2 = re.search(r'openjdk version "(\d+)', output)
        if match2:
            major = int(match2.group(1))
            if major >= 11:
                print(f"  [OK] OpenJDK {major} detected")
                return True
        print(f"  [WARN] Could not parse Java version from: {output[:200]}")
        # If java runs, assume it's OK (OpenDataLoader will fail clearly if not)
        return True
    except FileNotFoundError:
        print("  [ERROR] Java not found. OpenDataLoader requires Java 11+.")
        print("  Install: sudo apt install openjdk-21-jre  (or from adoptium.net)")
        return False
    except Exception as e:
        print(f"  [WARN] Java check failed: {e} — proceeding anyway")
        return True


def check_odl_installed() -> bool:
    """Verify opendataloader-pdf is importable."""
    try:
        import opendataloader_pdf
        print(f"  [OK] opendataloader-pdf available")
        return True
    except ImportError:
        print("  [ERROR] opendataloader-pdf not installed.")
        print("  Install: pip install opendataloader-pdf")
        return False


def clean_text(text: str) -> str:
    """Clean extracted text for corpus storage."""
    if not text:
        return ""
    text = text.strip()
    # Collapse multiple blank lines
    text = re.sub(r'\n{3,}', '\n\n', text)
    # Collapse multiple spaces
    text = re.sub(r' {2,}', ' ', text)
    # Remove markdown image references
    text = re.sub(r'!\[.*?\]\(.*?\)', '', text)
    # Remove bare URLs that are likely artifacts
    text = re.sub(r'https?://\S+', '', text)
    # Remove LaTeX artifacts that are noise for text analysis
    text = re.sub(r'\\[a-zA-Z]+\{[^}]*\}', '', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def count_words(text: str) -> int:
    return len(text.split())


def count_sentences(text: str) -> int:
    sentences = re.split(r'[.!?]+', text)
    return len([s for s in sentences if s.strip()])


def make_entry(entry_id: str, corpus_id: str, text: str, source_url: str,
               domain: str = "academic", language: str = "fr",
               quality_flag: str = "verified",
               collected_by: str = "opendataloader-pdf") -> dict:
    """Create a V3 CorpusEntry dict."""
    text = clean_text(text)
    return {
        "id": entry_id,
        "corpusId": corpus_id,
        "source": "human",
        "domain": domain,
        "language": language,
        "llmModel": None,
        "humanizer": None,
        "text": text,
        "metadata": {
            "wordCount": count_words(text),
            "sentenceCount": count_sentences(text),
            "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": collected_by,
            "sourceUrl": source_url,
            "qualityFlag": quality_flag,
        },
    }


def extract_with_odl(pdf_path: Path, output_dir: Path) -> tuple[dict | None, str | None]:
    """
    Run OpenDataLoader PDF extraction on a single file.

    Returns:
      - json_data: parsed JSON output (elements with types, bounding boxes) or None
      - markdown_text: markdown string from ODL or None
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    json_data = None
    markdown_text = None

    try:
        result = subprocess.run(
            [
                sys.executable, "-m", "opendataloader_pdf",
                str(pdf_path),
                "-o", str(output_dir),
                "-f", "json,markdown",
                "-q",  # quiet mode
            ],
            capture_output=True, text=True, timeout=120
        )

        if result.returncode != 0:
            print(f"    [WARN] ODL failed for {pdf_path.name}: {result.stderr[:200]}")
            return None, None

        # Read the JSON output (for structural metadata)
        json_output_path = output_dir / f"{pdf_path.stem}.json"
        if json_output_path.exists():
            try:
                with open(json_output_path, "r", encoding="utf-8") as f:
                    json_data = json.load(f)
            except json.JSONDecodeError:
                pass

        # Read the Markdown output (for text content — higher quality than element reconstruction)
        md_output_path = output_dir / f"{pdf_path.stem}.md"
        if md_output_path.exists():
            try:
                with open(md_output_path, "r", encoding="utf-8") as f:
                    markdown_text = f.read()
            except Exception:
                pass

        # If no markdown, try .markdown extension
        if not markdown_text:
            md_output_path2 = output_dir / f"{pdf_path.stem}.markdown"
            if md_output_path2.exists():
                try:
                    with open(md_output_path2, "r", encoding="utf-8") as f:
                        markdown_text = f.read()
                except Exception:
                    pass

        if not json_data and not markdown_text:
            print(f"    [WARN] No output for {pdf_path.name}")
            return None, None

        return json_data, markdown_text

    except subprocess.TimeoutExpired:
        print(f"    [WARN] Timeout extracting {pdf_path.name} (120s)")
        return None, None
    except Exception as e:
        print(f"    [WARN] Error extracting {pdf_path.name}: {e}")
        return None, None


def elements_to_markdown(elements: list[dict]) -> str:
    """
    Convert OpenDataLoader JSON elements to clean Markdown text.
    This produces higher-quality corpus text than raw markdown output
    because we can filter and reorder elements intelligently.
    """
    parts = []

    for elem in elements:
        elem_type = elem.get("type", "")
        content = elem.get("content", "")
        if not content or not content.strip():
            continue

        if elem_type == "heading":
            level = elem.get("heading level", 1)
            # Map heading levels to markdown
            level = max(1, min(level, 6))
            parts.append(f"\n{'#' * level} {content.strip()}\n")

        elif elem_type == "paragraph":
            # Skip very short paragraphs (likely captions, labels, footnotes)
            if len(content.strip()) < 30:
                continue
            parts.append(content.strip())

        elif elem_type == "table":
            # Include table content as text — tables are valuable for
            # academic and technical corpus diversity
            table_text = content.strip()
            if len(table_text) > 20:
                parts.append(table_text)

        elif elem_type == "list":
            # Lists add structural variety
            parts.append(content.strip())

        elif elem_type == "formula":
            # Formulas are rare in general corpus but valuable for academic
            # Include the LaTeX representation if available
            if content.strip() and len(content.strip()) > 5:
                parts.append(f"[Formule: {content.strip()}]")

        elif elem_type == "caption":
            # Captions are usually too short for standalone entries
            # but can be appended to the preceding paragraph context
            pass

        # Skip: header, footer, watermark, page-number (noise for text analysis)

    return "\n\n".join(parts)


def compute_structure_metadata(elements: list[dict], pdf_name: str) -> dict:
    """
    Compute structural metadata from OpenDataLoader JSON elements.
    This data feeds a future modStructuralUniformity analysis module.

    Key signals:
    - headingSizeStd / headingSizeMean: AI text tends to have very uniform heading sizes
    - elementRatio: distribution of element types (AI over-uses paragraphs, under-uses tables)
    - avgParagraphLength: AI text has more uniform paragraph lengths
    - listRatio: Human technical writing uses more lists
    - formulaCount: Academic papers have formulas; AI often omits them
    """
    if not elements:
        return {"error": "no elements", "pdf": pdf_name}

    type_counts = Counter(e.get("type", "unknown") for e in elements)
    total = len(elements)

    # Heading analysis
    heading_elements = [e for e in elements if e.get("type") == "heading"]
    heading_sizes = []
    heading_levels = []
    for h in heading_elements:
        fs = e.get("font size", 0) if (e := h) else 0
        if fs:
            heading_sizes.append(fs)
        level = h.get("heading level", 0)
        if level:
            heading_levels.append(level)

    # Paragraph length analysis
    paragraph_elements = [e for e in elements if e.get("type") == "paragraph"]
    paragraph_lengths = [len(e.get("content", "").split()) for e in paragraph_elements]
    paragraph_lengths = [l for l in paragraph_lengths if l > 0]

    # Table analysis
    table_elements = [e for e in elements if e.get("type") == "table"]

    # Formula analysis
    formula_elements = [e for e in elements if e.get("type") == "formula"]

    # List analysis
    list_elements = [e for e in elements if e.get("type") == "list"]

    # Bounding box analysis (page coverage uniformity)
    bboxes = [e.get("bounding box", []) for e in elements
              if e.get("bounding box") and len(e.get("bounding box", [])) == 4]

    # Compute stats
    def mean(lst):
        return sum(lst) / len(lst) if lst else 0

    def std(lst):
        if len(lst) < 2:
            return 0
        m = mean(lst)
        return (sum((x - m) ** 2 for x in lst) / len(lst)) ** 0.5

    heading_size_std = std(heading_sizes)
    heading_size_mean = mean(heading_sizes)
    paragraph_len_std = std(paragraph_lengths)
    paragraph_len_mean = mean(paragraph_lengths)

    # Heading level depth (how many distinct levels)
    unique_levels = len(set(heading_levels))

    # Structural uniformity score (lower = more uniform = more AI-like)
    # Combines heading size variation and paragraph length variation
    heading_cv = (heading_size_std / heading_size_mean) if heading_size_mean > 0 else 0
    paragraph_cv = (paragraph_len_std / paragraph_len_mean) if paragraph_len_mean > 0 else 0

    return {
        "pdf": pdf_name,
        "totalElements": total,
        "elementDistribution": dict(type_counts),
        "elementRatios": {k: v / total for k, v in type_counts.items()},
        "headings": {
            "count": len(heading_elements),
            "uniqueLevels": unique_levels,
            "fontSizes": heading_sizes[:10],  # first 10 for inspection
            "meanFontSize": round(heading_size_mean, 2),
            "stdFontSize": round(heading_size_std, 2),
            "coefficientOfVariation": round(heading_cv, 4),
        },
        "paragraphs": {
            "count": len(paragraph_elements),
            "wordLengths": {
                "mean": round(paragraph_len_mean, 1),
                "std": round(paragraph_len_std, 1),
                "min": min(paragraph_lengths) if paragraph_lengths else 0,
                "max": max(paragraph_lengths) if paragraph_lengths else 0,
                "coefficientOfVariation": round(paragraph_cv, 4),
            },
        },
        "tables": {
            "count": len(table_elements),
            "ratio": round(len(table_elements) / total, 4) if total else 0,
        },
        "formulas": {
            "count": len(formula_elements),
            "ratio": round(len(formula_elements) / total, 4) if total else 0,
        },
        "lists": {
            "count": len(list_elements),
            "ratio": round(len(list_elements) / total, 4) if total else 0,
        },
        "boundingBoxes": {
            "count": len(bboxes),
        },
        # Structural AI-signal score (0-1, higher = more AI-like)
        # AI text tends to: uniform heading sizes (low CV), uniform paragraph lengths (low CV),
        # few tables, few formulas, few lists — mostly paragraphs
        "aiStructureSignal": round(
            min(1.0, (
                (1 - min(heading_cv, 1)) * 0.25 +      # Uniform headings
                (1 - min(paragraph_cv, 1)) * 0.25 +     # Uniform paragraphs
                (1 - min(len(table_elements) / max(total * 0.05, 1), 1)) * 0.2 +  # Few tables
                (1 - min(len(list_elements) / max(total * 0.03, 1), 1)) * 0.15 +   # Few lists
                (1 - min(len(formula_elements) / max(total * 0.01, 1), 1)) * 0.15  # Few formulas
            )),
            4
        ),
    }


def download_pdf(url: str, output_path: Path, timeout: int = 60) -> bool:
    """Download a PDF from a URL to output_path. Returns True on success."""
    try:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "UnRobot-CorpusBot/1.0 (research corpus acquisition)",
                "Accept": "application/pdf,*/*",
            },
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status != 200:
                print(f"HTTP {resp.status}")
                return False
            content_type = resp.headers.get("Content-Type", "")
            if "pdf" not in content_type and "octet-stream" not in content_type:
                print(f"non-PDF content-type: {content_type}")
                return False
            total = 0
            chunk_size = 8192
            with open(output_path, "wb") as f:
                while True:
                    chunk = resp.read(chunk_size)
                    if not chunk:
                        break
                    f.write(chunk)
                    total += len(chunk)
                    # Max 50 MB per PDF
                    if total > 50 * 1024 * 1024:
                        print(f"too large ({total // 1024 // 1024}MB > 50MB)")
                        output_path.unlink(missing_ok=True)
                        return False
        return True
    except urllib.error.HTTPError as e:
        print(f"HTTP {e.code}")
        return False
    except Exception as e:
        print(f"download error: {e}")
        return False


def resolve_arxiv_pdf_url(url: str) -> str:
    """Convert an arXiv abstract URL to its PDF URL."""
    # https://arxiv.org/abs/2301.07041 → https://arxiv.org/pdf/2301.07041
    m = re.match(r'https?://arxiv\.org/abs/(\d+\.\d+)', url)
    if m:
        return f"https://arxiv.org/pdf/{m.group(1)}"
    # Already a PDF URL
    if "arxiv.org/pdf/" in url:
        return url
    return url


def resolve_hal_pdf_url(url: str) -> str:
    """Convert a HAL document URL to its PDF download URL."""
    # https://hal.science/hal-01234567 → try to find the PDF link
    m = re.match(r'https?://hal\.science/(hal-\d+)', url)
    if m:
        doc_id = m.group(1)
        return f"https://hal.science/{doc_id}/file/{doc_id}.pdf"
    return url


def process_urls(url_file: Path, corpus_id: str, domain: str,
                 max_entries: int = 50, min_words: int = 100,
                 force_language: Optional[str] = None) -> tuple[list[dict], list[dict]]:
    """
    Download PDFs from URLs listed in a file and process them with OpenDataLoader.

    URL file format: one URL per line, empty lines and # comments ignored.
    Supports arXiv and HAL URLs (auto-resolved to PDF links).

    Returns:
      - entries: list of V3 CorpusEntry dicts
      - structure_data: list of structural metadata dicts
    """
    if not url_file.exists():
        print(f"  [ERROR] URL file not found: {url_file}")
        return [], []

    with open(url_file, "r") as f:
        urls = [
            line.strip() for line in f
            if line.strip() and not line.strip().startswith("#")
        ]

    if not urls:
        print(f"  [WARN] No URLs found in {url_file}")
        return [], []

    print(f"  Loaded {len(urls)} URLs from {url_file.name}")

    # Download directory
    dl_dir = url_file.parent / ".pdf-downloads"
    dl_dir.mkdir(parents=True, exist_ok=True)

    entries = []
    structure_data = []
    seen_hashes = set()
    counter = 0
    download_errors = 0
    extraction_errors = 0

    for raw_url in urls:
        if counter >= max_entries:
            break

        # Resolve URL
        url = raw_url
        if "arxiv.org" in url:
            url = resolve_arxiv_pdf_url(url)
        elif "hal.science" in url:
            url = resolve_hal_pdf_url(url)

        # Sanitize filename from URL
        parsed = urllib.parse.urlparse(url)
        safe_name = re.sub(r'[^\w\-.]', '_', parsed.path.split("/")[-1]) or "document"
        if not safe_name.endswith(".pdf"):
            safe_name += ".pdf"
        pdf_path = dl_dir / safe_name

        print(f"  [{counter + 1}/{min(len(urls), max_entries)}] {raw_url[:60]}...", end=" ", flush=True)

        # Download if not cached
        if not pdf_path.exists():
            ok = download_pdf(url, pdf_path)
            if not ok:
                print("DOWNLOAD FAILED")
                download_errors += 1
                continue
        else:
            print("(cached) ", end="", flush=True)

        # Extract with OpenDataLoader
        tmp_dir = dl_dir / f".odl-{safe_name}"
        json_data, markdown_text = extract_with_odl(pdf_path, tmp_dir)

        if not json_data and not markdown_text:
            print("EXTRACT FAILED")
            extraction_errors += 1
            continue

        # Flatten JSON elements
        elements = []
        if json_data:
            if isinstance(json_data, dict):
                if "kids" in json_data:
                    elements = json_data["kids"]
                elif "pages" in json_data:
                    for page in json_data["pages"]:
                        elements.extend(page.get("elements", page.get("kids", [])))
                elif "elements" in json_data:
                    elements = json_data["elements"]
            elif isinstance(json_data, list):
                elements = json_data

        # Get text
        if markdown_text and len(markdown_text.strip()) > 100:
            text = clean_text(markdown_text)
        elif elements:
            text = elements_to_markdown(elements)
            text = clean_text(text)
        else:
            print("NO USABLE TEXT")
            extraction_errors += 1
            continue

        word_count = count_words(text)
        if word_count < min_words:
            print(f"SKIP ({word_count}w < {min_words}w)")
            continue

        # Dedup
        content_hash = hashlib.md5(text[:200].encode()).hexdigest()
        if content_hash in seen_hashes:
            print("SKIP (duplicate)")
            continue
        seen_hashes.add(content_hash)

        language = force_language or detect_language(text)
        prefix_map = {"S-001": "acad", "S-003": "tech"}
        prefix = prefix_map.get(corpus_id, "doc")
        entry_id = f"{prefix}-{language}-odl-url-{counter:04d}"

        entry = make_entry(
            entry_id=entry_id,
            corpus_id=corpus_id,
            text=text,
            source_url=raw_url,
            domain=domain,
            language=language,
            quality_flag="verified",
            collected_by="opendataloader-pdf-url",
        )
        entry["metadata"]["extractionTool"] = "opendataloader-pdf"
        entry["metadata"]["originalUrl"] = raw_url
        entry["metadata"]["resolvedPdfUrl"] = url

        entries.append(entry)

        struct = compute_structure_metadata(elements, safe_name)
        struct["entryId"] = entry_id
        struct["sourceUrl"] = raw_url
        struct["language"] = language
        struct["wordCount"] = word_count
        structure_data.append(struct)

        print(f"OK ({word_count}w, {language})")
        counter += 1

    # Cleanup temp dirs
    for d in dl_dir.glob(".odl-*"):
        shutil.rmtree(d, ignore_errors=True)

    print(f"\n  Processed {counter} entries ({download_errors} download errors, {extraction_errors} extraction errors)")
    return entries, structure_data


def detect_language(text: str) -> str:
    """
    Simple language detection based on character patterns.
    Returns 'fr', 'en', or 'other'.
    """
    if not text:
        return "fr"

    fr_indicators = len(re.findall(r'[àâäéèêëïîôùûüçœæ]', text, re.I))
    en_indicators = len(re.findall(r'\bthe\b|\bof\b|\bis\b|\bare\b|\band\b|\bthat\b', text, re.I))

    total_chars = len(text)
    if total_chars < 50:
        return "fr"

    fr_ratio = fr_indicators / total_chars
    en_ratio = en_indicators / max(total_chars / 5, 1)  # normalize (words are ~5 chars)

    if fr_ratio > 0.005:
        return "fr"
    elif en_ratio > 0.3:
        return "en"
    return "fr"  # default for this project


def process_pdfs(input_dir: Path, corpus_id: str, domain: str,
                 max_entries: int = 50, min_words: int = 100,
                 force_language: Optional[str] = None) -> tuple[list[dict], list[dict]]:
    """
    Process all PDFs in input_dir using OpenDataLoader.

    Returns:
      - entries: list of V3 CorpusEntry dicts
      - structure_data: list of structural metadata dicts
    """
    pdf_files = sorted(glob.glob(str(input_dir / "**" / "*.pdf"), recursive=True))
    pdf_files = [Path(p) for p in pdf_files]

    if not pdf_files:
        print(f"  [WARN] No PDF files found in {input_dir}")
        return [], []

    print(f"  Found {len(pdf_files)} PDF files")

    entries = []
    structure_data = []
    seen_hashes = set()
    counter = 0
    errors = 0

    # Temp directory for ODL output
    tmp_dir = input_dir / ".odl-tmp"

    for pdf_path in pdf_files:
        if counter >= max_entries:
            break

        print(f"  [{counter + 1}/{min(len(pdf_files), max_entries)}] {pdf_path.name}...", end=" ", flush=True)

        # Extract with OpenDataLoader (JSON for structure + Markdown for text)
        json_data, markdown_text = extract_with_odl(pdf_path, tmp_dir / pdf_path.stem)

        if not json_data and not markdown_text:
            print("SKIP (extraction failed)")
            errors += 1
            continue

        # Flatten JSON elements for structural metadata
        elements = []
        if json_data:
            if isinstance(json_data, dict):
                if "kids" in json_data:
                    elements = json_data["kids"]
                elif "pages" in json_data:
                    for page in json_data["pages"]:
                        elements.extend(page.get("elements", page.get("kids", [])))
                elif "elements" in json_data:
                    elements = json_data["elements"]
            elif isinstance(json_data, list):
                elements = json_data

        # Use Markdown as primary text (higher quality), fallback to element reconstruction
        if markdown_text and len(markdown_text.strip()) > 100:
            text = clean_text(markdown_text)
        elif elements:
            text = elements_to_markdown(elements)
            text = clean_text(text)
        else:
            print("SKIP (no usable text)")
            errors += 1
            continue

        # Check minimum word count
        word_count = count_words(text)
        if word_count < min_words:
            print(f"SKIP ({word_count} words < {min_words} min)")
            continue

        # Dedup by content hash
        content_hash = hashlib.md5(text[:200].encode()).hexdigest()
        if content_hash in seen_hashes:
            print("SKIP (duplicate)")
            continue
        seen_hashes.add(content_hash)

        # Detect language
        language = force_language or detect_language(text)

        # Determine prefix based on corpus
        prefix_map = {"S-001": "acad", "S-003": "tech"}
        prefix = prefix_map.get(corpus_id, "doc")
        lang_suffix = language

        entry_id = f"{prefix}-{lang_suffix}-odl-{counter:04d}"
        source_url = f"file://{pdf_path}"

        entry = make_entry(
            entry_id=entry_id,
            corpus_id=corpus_id,
            text=text,
            source_url=source_url,
            domain=domain,
            language=language,
            quality_flag="verified",
            collected_by="opendataloader-pdf-v2",
        )

        # Enrich metadata with ODL-specific info
        entry["metadata"]["extractionTool"] = "opendataloader-pdf"
        entry["metadata"]["extractionVersion"] = "2.4.7"
        entry["metadata"]["originalFilename"] = pdf_path.name

        entries.append(entry)

        # Compute structural metadata
        struct = compute_structure_metadata(elements, pdf_path.name)
        struct["entryId"] = entry_id
        struct["language"] = language
        struct["wordCount"] = word_count
        structure_data.append(struct)

        print(f"OK ({word_count} words, {len(elements)} elements, {language})")
        counter += 1

    # Cleanup temp dir
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir, ignore_errors=True)

    print(f"\n  Processed {counter} entries ({errors} errors, {len(pdf_files)} total PDFs)")
    return entries, structure_data


def compute_manifest(entries: list[dict], corpus_id: str, name: str,
                     description: str) -> dict:
    """Compute a V3-compliant manifest."""
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    word_counts = [e["metadata"]["wordCount"] for e in entries] if entries else [0]

    source_dist: dict[str, int] = {}
    domain_dist: dict[str, int] = {}
    lang_dist: dict[str, int] = {}
    quality_dist: dict[str, int] = {}
    collector_dist: dict[str, int] = {}

    for e in entries:
        source_dist[e["source"]] = source_dist.get(e["source"], 0) + 1
        domain_dist[e["domain"]] = domain_dist.get(e["domain"], 0) + 1
        lang_dist[e["language"]] = lang_dist.get(e["language"], 0) + 1
        q = e["metadata"].get("qualityFlag", "unknown")
        quality_dist[q] = quality_dist.get(q, 0) + 1
        c = e["metadata"].get("collectedBy", "unknown")
        collector_dist[c] = collector_dist.get(c, 0) + 1

    targets = {"S-001": 500, "S-002": 500, "S-003": 300, "S-004": 1000, "S-005": 300}
    sorted_json = json.dumps(sorted(entries, key=lambda x: x["id"]), ensure_ascii=False)

    return {
        "corpusId": corpus_id,
        "name": name,
        "description": description,
        "version": "1.0.0",
        "language": list(lang_dist.keys()),
        "targetSize": targets.get(corpus_id, 500),
        "currentSize": len(entries),
        "checksum": hashlib.sha256(sorted_json.encode()).hexdigest(),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": total_words / len(entries) if entries else 0,
            "minWordCount": min(word_counts) if word_counts else 0,
            "maxWordCount": max(word_counts) if word_counts else 0,
            "avgSentenceCount": (
                sum(e["metadata"]["sentenceCount"] for e in entries) / len(entries)
                if entries else 0
            ),
            "sourceDistribution": source_dist,
            "domainDistribution": domain_dist,
            "languageDistribution": lang_dist,
            "qualityDistribution": quality_dist,
            "collectedByDistribution": collector_dist,
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }


def print_structure_summary(structure_data: list[dict]):
    """Print a summary of structural metadata across all processed PDFs."""
    if not structure_data:
        return

    print(f"\n  {'─' * 60}")
    print(f"  STRUCTURAL METADATA SUMMARY")
    print(f"  {'─' * 60}")

    avg_ai_signal = sum(s.get("aiStructureSignal", 0) for s in structure_data) / len(structure_data)
    avg_heading_cv = sum(
        s.get("headings", {}).get("coefficientOfVariation", 0) for s in structure_data
    ) / len(structure_data)
    avg_paragraph_cv = sum(
        s.get("paragraphs", {}).get("wordLengths", {}).get("coefficientOfVariation", 0)
        for s in structure_data
    ) / len(structure_data)
    avg_table_ratio = sum(
        s.get("tables", {}).get("ratio", 0) for s in structure_data
    ) / len(structure_data)
    avg_formula_ratio = sum(
        s.get("formulas", {}).get("ratio", 0) for s in structure_data
    ) / len(structure_data)
    avg_list_ratio = sum(
        s.get("lists", {}).get("ratio", 0) for s in structure_data
    ) / len(structure_data)

    print(f"  Avg AI Structure Signal:     {avg_ai_signal:.4f} (0=human-like, 1=AI-like)")
    print(f"  Avg Heading CV:              {avg_heading_cv:.4f} (lower=more uniform)")
    print(f"  Avg Paragraph Length CV:     {avg_paragraph_cv:.4f} (lower=more uniform)")
    print(f"  Avg Table Ratio:             {avg_table_ratio:.4f}")
    print(f"  Avg Formula Ratio:           {avg_formula_ratio:.4f}")
    print(f"  Avg List Ratio:              {avg_list_ratio:.4f}")

    # Top 5 most AI-like documents
    sorted_by_signal = sorted(structure_data, key=lambda s: s.get("aiStructureSignal", 0), reverse=True)
    print(f"\n  Top 5 most AI-structured documents:")
    for s in sorted_by_signal[:5]:
        print(f"    {s['pdf']}: signal={s.get('aiStructureSignal', 0):.3f}, "
              f"headings={s.get('headings', {}).get('count', 0)}, "
              f"paragraphs={s.get('paragraphs', {}).get('count', 0)}, "
              f"tables={s.get('tables', {}).get('count', 0)}")

    print(f"  {'─' * 60}")


def main():
    parser = argparse.ArgumentParser(
        description="Fetch corpus entries from PDF files using OpenDataLoader",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Local PDF files:
  python fetch-pdf-opendataloader.py --corpus S-001 --input ./papers/ --max 50
  python fetch-pdf-opendataloader.py --corpus S-003 --input ./specs/ --max 30
  python fetch-pdf-opendataloader.py --corpus S-001 --input ./papers/ --max 100 --language en

  # Remote PDFs from URL list (arXiv, HAL, or direct PDF links):
  python fetch-pdf-opendataloader.py --corpus S-001 --urls ./arxiv-urls.txt --max 30
  python fetch-pdf-opendataloader.py --corpus S-001 --urls ./hal-papers.txt --max 20 --language fr --merge

  URL list file format: one URL per line, # comments and blank lines ignored.
  Supported: arXiv abs URLs, HAL document URLs, direct PDF links.
        """
    )
    # ── Mutually exclusive input modes ──
    input_group = parser.add_mutually_exclusive_group(required=True)
    input_group.add_argument(
        "--input", type=Path, default=None,
        help="Directory containing PDF files (searched recursively)"
    )
    input_group.add_argument(
        "--urls", type=Path, default=None,
        help="Text file with one PDF URL per line (supports arXiv, HAL, direct links)"
    )
    parser.add_argument(
        "--corpus", choices=["S-001", "S-003"],
        required=True,
        help="Target corpus (S-001=academic, S-003=technical)"
    )
    parser.add_argument(
        "--max", type=int, default=50,
        help="Maximum entries to produce (default: 50)"
    )
    parser.add_argument(
        "--min-words", type=int, default=100,
        help="Minimum word count per entry (default: 100)"
    )
    parser.add_argument(
        "--language", choices=["fr", "en"], default=None,
        help="Force language detection (default: auto-detect)"
    )
    parser.add_argument(
        "--merge", action="store_true",
        help="Merge results into the main corpus file after processing"
    )
    args = parser.parse_args()

    # ── Config per corpus ──
    corpus_config = {
        "S-001": {
            "domain": "academic",
            "name": "Corpus Académique (OpenDataLoader PDF)",
            "description": "Documents académiques extraits de PDFs via OpenDataLoader (papers, thèses, articles)",
        },
        "S-003": {
            "domain": "technical",
            "name": "Corpus Technique (OpenDataLoader PDF)",
            "description": "Documentation technique extraite de PDFs via OpenDataLoader (specs, rapports, docs)",
        },
    }

    config = corpus_config[args.corpus]
    is_url_mode = args.urls is not None
    input_desc = f"URLs from {args.urls.name}" if is_url_mode else str(args.input)

    print(f"{'=' * 60}")
    print(f"OpenDataLoader PDF Corpus Acquisition")
    print(f"  Corpus: {args.corpus} ({config['domain']})")
    print(f"  Mode:   {'URL download' if is_url_mode else 'Local files'}")
    print(f"  Input:  {input_desc}")
    print(f"  Max:    {args.max} entries")
    print(f"{'=' * 60}\n")

    # ── Pre-flight checks ──
    print("[PRE-FLIGHT]")

    if is_url_mode:
        if not args.urls.exists():
            print(f"  [ERROR] URL file not found: {args.urls}")
            sys.exit(1)
    else:
        if not args.input.exists():
            print(f"  [ERROR] Input directory not found: {args.input}")
            sys.exit(1)

    if not check_java_version():
        sys.exit(1)

    if not check_odl_installed():
        sys.exit(1)

    print()

    # ── Process PDFs ──
    if is_url_mode:
        print(f"[DOWNLOAD+EXTRACTION] Processing URLs from {args.urls.name}...")
        entries, structure_data = process_urls(
            url_file=args.urls,
            corpus_id=args.corpus,
            domain=config["domain"],
            max_entries=args.max,
            min_words=args.min_words,
            force_language=args.language,
        )
    else:
        print(f"[EXTRACTION] Processing PDFs from {args.input}...")
        entries, structure_data = process_pdfs(
            input_dir=args.input,
            corpus_id=args.corpus,
            domain=config["domain"],
            max_entries=args.max,
            min_words=args.min_words,
            force_language=args.language,
        )

    if not entries:
        print("\nNo entries extracted. Exiting.")
        sys.exit(0)

    # ── Save intermediate files ──
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    suffix = "opendataloader-url" if is_url_mode else "opendataloader"

    entries_path = DATASETS_DIR / f"{args.corpus}-{suffix}.json"
    with open(entries_path, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    print(f"\n[SAVE] {len(entries)} entries → {entries_path.name}")

    manifest = compute_manifest(entries, args.corpus, config["name"], config["description"])
    manifest_path = DATASETS_DIR / f"{args.corpus}-{suffix}-manifest.json"
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"[SAVE] Manifest → {manifest_path.name}")

    # Save structural metadata (separate file — not part of V3 corpus schema)
    structure_path = DATASETS_DIR / f"{args.corpus}-{suffix}-structure.json"
    with open(structure_path, "w", encoding="utf-8") as f:
        json.dump(structure_data, f, ensure_ascii=False, indent=2)
    print(f"[SAVE] Structural metadata → {structure_path.name}")

    # ── Print structural summary ──
    print_structure_summary(structure_data)

    # ── Optional: merge into main corpus ──
    if args.merge:
        print(f"\n[MERGE] Merging into main {args.corpus}.json...")
        main_corpus_path = DATASETS_DIR / f"{args.corpus}.json"
        existing = []
        if main_corpus_path.exists():
            with open(main_corpus_path, "r", encoding="utf-8") as f:
                existing = json.load(f)

        combined = existing + entries

        # Deduplicate
        seen = set()
        unique = []
        for e in combined:
            h = hashlib.md5(e["text"][:200].encode()).hexdigest()
            if h not in seen:
                seen.add(h)
                unique.append(e)

        # Reindex
        prefix_map = {"S-001": "acad", "S-003": "tech"}
        prefix = prefix_map.get(args.corpus, "doc")
        # FR first, then EN
        fr_entries = [e for e in unique if e["language"] == "fr"]
        en_entries = [e for e in unique if e["language"] == "en"]
        for i, e in enumerate(fr_entries):
            e["id"] = f"{prefix}-fr-{i:04d}"
            e["corpusId"] = args.corpus
        for i, e in enumerate(en_entries):
            e["id"] = f"{prefix}-en-{i:04d}"
            e["corpusId"] = args.corpus
        merged = fr_entries + en_entries
        merged.sort(key=lambda x: x["id"])

        # Save merged
        with open(main_corpus_path, "w", encoding="utf-8") as f:
            json.dump(merged, f, ensure_ascii=False, indent=2)
        print(f"  [MERGE] {args.corpus}.json: {len(merged)} entries ({len(existing)} existing + {len(entries)} new, {len(combined) - len(merged)} dupes removed)")

        # Update main manifest
        merged_manifest = compute_manifest(merged, args.corpus,
            config["name"].replace(f" ({suffix})", ""),
            config["description"].replace(f" via {suffix}", ""))
        merged_manifest["version"] = "2.0.0"
        merged_manifest_path = DATASETS_DIR / f"{args.corpus}-manifest.json"
        with open(merged_manifest_path, "w", encoding="utf-8") as f:
            json.dump(merged_manifest, f, ensure_ascii=False, indent=2)
        print(f"  [MERGE] Manifest updated → {merged_manifest_path.name}")

    # ── Final summary ──
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    print(f"\n{'=' * 60}")
    print(f"DONE: {len(entries)} entries, {total_words:,} words")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    main()