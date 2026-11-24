"""Build reviewed, page-scoped RAG excerpts. Requires pypdf (offline extraction)."""
import argparse
import hashlib
import json
import logging
import re
from pathlib import Path
from pypdf import PdfReader
from structured_chunks import split_children

logging.getLogger("pypdf").setLevel(logging.ERROR)
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--source-dir", type=Path, default=ROOT.parent / "sources")
parser.add_argument("--output", type=Path, default=ROOT / "tmp/rag-staging/documents.json")
parser.add_argument("--report-output", type=Path, default=ROOT / "tmp/rag-staging/report.json")
args = parser.parse_args()
manifest = json.loads((ROOT / "scripts/pdf-sources.json").read_text(encoding="utf-8"))
chunks = []
parents = []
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
        boundaries = [(0, headings[0][1] if headings and headings[0][0] == 0 else source['title'])]
        for _, heading in headings:
            # Short fragments are often diagram labels, not section headings.
            if len(heading.split()) < 2 or heading.startswith(('•', '(')):
                continue
            position = text.find(heading)
            if position > 0 and text[position - 1] == ' ':
                boundaries.append((position, heading))
        boundaries = sorted(dict(boundaries).items())
        page_chunk = 0
        raw_blocks = re.split(r'\n\s*\n|(?=^\s*(?:[•■]|[A-Z]\.|[0-9]+\.)\s+)', raw, flags=re.M)
        for section_number, (section_start, heading) in enumerate(boundaries):
            section_end = boundaries[section_number + 1][0] if section_number + 1 < len(boundaries) else len(text)
            section_text = text[section_start:section_end].strip()
            if len(section_text.split()) < 6:
                continue
            parent_id = f"parent:{source['id']}:{page}:{section_number}"
            section_path = [source['title']] + ([heading] if heading != source['title'] else [])
            prefix = " > ".join(section_path) + " | " + source['system'] + "\n"
            parents.append({"id": parent_id, "documentId": source['id'], "page": page, "text": section_text})
            blocks = []
            block_cursor = 0
            for raw_block in raw_blocks:
                block = re.sub(r"\s+", " ", raw_block).strip()
                position = section_text.find(block, block_cursor) if block else -1
                if position >= 0:
                    blocks.append((position, position + len(block), bool(re.match(r'^(?:[•■]|[A-Z]\.|[0-9]+\.)\s+', block))))
                    block_cursor = position + len(block)
            for offset, end_offset in split_children(section_text, prefix, blocks):
                excerpt = section_text[offset:end_offset]
                chunk = {
                    "id": f"pdf:{source['id']}:{page}:{page_chunk}", "kind": "document",
                    "system": source["system"], "region": None,
                    "title": f"{source['title']} · PDF p. {page}", "text": excerpt,
                    "documentId": source["id"], "page": page, "fileHash": digest,
                    "parentId": parent_id, "sectionPath": section_path, "section": heading,
                    "start": offset, "end": end_offset,
                    "regions": source.get("regionsByPage", {}).get(str(page), source.get("regions", [])),
                    "embeddingText": prefix + excerpt,
                    "source": {"title": f"{source['title']} · PDF p. {page}",
                               "url": f"{source['url'].split('#')[0]}#page={page}" if ".pdf" in source["url"].lower() else source["url"],
                               "author": source["author"], "publisher": source["publisher"], "date": source["date"], "page": page}
                }
                chunks.append(chunk)
                count += 1
                page_chunk += 1
        
    report.append({**source, "sha256": digest, "totalPages": len(reader.pages), "chunks": count})
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(chunks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
args.output.with_name("parents.json").write_text(json.dumps(parents, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
args.report_output.parent.mkdir(parents=True, exist_ok=True)
args.report_output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Prepared {len(chunks)} excerpts from {len(report)} PDFs.")
