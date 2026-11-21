"""Build reviewed, page-scoped RAG excerpts. Requires pypdf (offline extraction)."""
import argparse
import hashlib
import json
import logging
import re
from pathlib import Path
from pypdf import PdfReader

logging.getLogger("pypdf").setLevel(logging.ERROR)
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--source-dir", type=Path, default=ROOT.parent / "sources")
parser.add_argument("--output", type=Path, default=ROOT / "api/_lib/documents.json")
parser.add_argument("--report-output", type=Path, default=ROOT / "scripts/pdf-source-report.json")
args = parser.parse_args()
manifest = json.loads((ROOT / "scripts/pdf-sources.json").read_text(encoding="utf-8"))
chunks = []
report = []
for source in manifest:
    path = args.source_dir / source["file"]
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    reader = PdfReader(path)
    count = 0
    for page in source["pages"]:
        raw = reader.pages[page - 1].extract_text() or ""
        raw = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", raw)
        lines = [line.strip() for line in raw.splitlines()]
        lines = [line for line in lines if line and not re.fullmatch(r"\d+|Slide\s+[\d.a-z ]+|Medical Terminology|Lecture 4|Dr Ammar Waham Ashor", line, re.I)]
        text = re.sub(r"\s+", " ", " ".join(lines)).strip()
        for kind in ("start", "end"):
            marker = source.get(kind, {}).get(str(page))
            if marker:
                found = re.search(re.escape(marker), text, re.I)
                if not found:
                    raise ValueError(f"Review marker missing: {source['id']} page {page}: {marker}")
                text = text[found.start():] if kind == "start" else text[:found.start()]
        if len(text.split()) < 6:
            raise ValueError(f"Insufficient text: {source['id']} page {page}")
        words = text.split()
        heading_lines = []
        for line in lines:
            value = line.strip()
            if len(value) % 2 == 0 and value[:len(value) // 2].casefold() == value[len(value) // 2:].casefold():
                value = value[:len(value) // 2].strip()
            tokens = value.split()
            if (len(value) > 80 or len(tokens) > 6 or re.search(r"[,;:!?]$|[.!?]", value)
                    or not value[:1].isupper()):
                continue
            title_case = all(not token[:1].isalpha() or token[:1].isupper()
                             or token.lower() in {"and", "or", "of", "the", "to", "in", "for"}
                             for token in tokens)
            if value.isupper() or title_case or len(tokens) <= 3:
                heading_lines.append(value)
        headings = []
        search_from = 0
        for heading in heading_lines:
            found = text.lower().find(heading.lower(), search_from)
            if found >= 0:
                headings.append((len(text[:found].split()), heading))
                search_from = found + len(heading)
        # Overlap never crosses a page, so every citation has an exact PDF page.
        for number, start in enumerate(range(0, len(words), 200)):
            excerpt = " ".join(words[start:start + 240])
            if number and len(words[start:]) < 40:
                break
            section = next(((heading_index, heading) for heading_index, heading in reversed(headings) if heading_index <= start), None)
            chunk = {
                "id": f"pdf:{source['id']}:{page}:{number}", "kind": "document",
                "system": source["system"], "region": None,
                "title": f"{source['title']} · PDF p. {page}", "text": excerpt,
                "documentId": source["id"], "page": page, "fileHash": digest,
                "source": {"title": f"{source['title']} · PDF p. {page}", "url": f"{source['url']}#page={page}",
                           "author": source["author"], "publisher": source["publisher"], "date": source["date"], "page": page}
            }
            if section:
                chunk["section"] = section[1]
            chunks.append(chunk)
            count += 1
        
    report.append({**source, "sha256": digest, "totalPages": len(reader.pages), "chunks": count})
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(chunks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
args.report_output.parent.mkdir(parents=True, exist_ok=True)
args.report_output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Prepared {len(chunks)} excerpts from {len(report)} PDFs.")
