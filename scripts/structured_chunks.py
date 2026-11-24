"""Page-local, source-preserving child chunks. No model calls."""
import re


def split_children(text, prefix, blocks=None):
    def sentences_in(a, b):
        return [(a + match.start(), a + match.end()) for match in re.finditer(r"\S[\s\S]*?(?:[.!?](?=\s|$)|$)", text[a:b]) if match.group().strip()]
    units = []
    cursor = 0
    for a, b, is_list in sorted(blocks or []):
        if a < cursor:
            continue
        units.extend(sentences_in(cursor, a))
        fits = len((prefix + text[a:b]).encode('utf-8')) <= 2048 and len(text[a:b].split()) <= 240
        if is_list and not fits:
            raise ValueError('Oversized list item: manual source review required')
        units.extend([(a, b)] if fits else sentences_in(a, b))
        cursor = b
    units.extend(sentences_in(cursor, len(text)))
    start = None
    end = 0
    previous = None
    for a, b in units:
        if len((prefix + text[a:b]).encode('utf-8')) > 2048 or len(text[a:b].split()) > 240:
            raise ValueError('Oversized indivisible sentence: manual source review required')
        if start is not None and (len(text[start:end].split()) >= 180 or len((prefix + text[start:b]).encode('utf-8')) > 2048
                                  or len(text[start:b].split()) > 240):
            yield start, end
            start = a
            if previous is not None:
                overlap_start, overlap_end = previous
                if len(text[overlap_start:overlap_end].split()) <= 40 and len((prefix + text[overlap_start:b]).encode('utf-8')) <= 2048 and len(text[overlap_start:b].split()) <= 240:
                    start = overlap_start
        if start is None:
            start = a
        end = b
        trailing = sentences_in(a, b)
        previous = trailing[-1] if trailing else None
    if start is not None:
        yield start, end
