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
        text = reader.pages[page - 1].extract_text() or ""
        text = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", text)
        lines = [line.strip() for line in text.splitlines()]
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
        # Overlap never crosses a page, so every citation has an exact PDF page.
        for number, start in enumerate(range(0, len(words), 200)):
            excerpt = " ".join(words[start:start + 240])
            if number and len(words[start:]) < 40:
                break
            chunks.append({
                "id": f"pdf:{source['id']}:{page}:{number}", "kind": "document",
                "system": source["system"], "region": None,
                "title": f"{source['title']} · PDF p. {page}", "text": excerpt,
                "documentId": source["id"], "page": page, "fileHash": digest,
                "source": {"title": f"{source['title']} · PDF p. {page}", "url": f"{source['url']}#page={page}",
                           "author": source["author"], "publisher": source["publisher"], "date": source["date"], "page": page}
            })
            count += 1
        
    report.append({**source, "sha256": digest, "totalPages": len(reader.pages), "chunks": count})
output = ROOT / "api/_lib/documents.json"
output.write_text(json.dumps(chunks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(ROOT / "scripts/pdf-source-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Prepared {len(chunks)} excerpts from {len(report)} PDFs.")
