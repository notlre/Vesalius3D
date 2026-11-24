"""Source-preserving extraction checks; no provider calls."""
import importlib.util
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('structured_chunks', root / 'scripts/structured_chunks.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
text = ' '.join(f"Sentence {i} contains words describing the anatomy of bone tissue." for i in range(80))
spans = list(module.split_children(text, 'Bone histology\n'))
assert len(spans) > 1
assert spans[0][0] == 0 and spans[-1][1] == len(text)
assert all(len(text[a:b].split()) <= 240 and len(('Bone histology\n' + text[a:b]).encode()) <= 2048 for a, b in spans)
assert all(current[0] < previous[1] for previous, current in zip(spans, spans[1:]))
try:
    list(module.split_children('x' * 3000, ''))
    raise AssertionError('Oversized sentence must require review')
except ValueError:
    pass
paragraph = ' '.join('Anatomy describes bone structure.' for _ in range(50))
assert list(module.split_children(paragraph, '', [(0, len(paragraph), False)])) == [(0, len(paragraph))]
try:
    list(module.split_children('A. ' + 'word ' * 300, '', [(0, 1503, True)]))
    raise AssertionError('Oversized list item must require review')
except ValueError:
    pass
documents = json.loads((root / 'tmp/rag-staging/documents.json').read_text(encoding='utf-8'))
parents = {p['id']: p for p in json.loads((root / 'tmp/rag-staging/parents.json').read_text(encoding='utf-8'))}
assert len({c['documentId'] for c in documents}) == 8
for child in documents:
    parent = parents[child['parentId']]
    assert parent['page'] == child['page'] and parent['documentId'] == child['documentId']
    assert parent['text'][child['start']:child['end']] == child['text']
    assert len(child['embeddingText'].encode('utf-8')) <= 2048
    assert len(child['text'].split()) <= 240
    assert 'Assessment Physical assessment' not in child['text']
assert not any(c['documentId'] == 'muscle-essentials' and c['page'] == 38 for c in documents)
assert not any(c['documentId'] == 'tiu-musculoskeletal' and c['page'] in [5, 12] for c in documents)
print('Structured extraction checks passed: eight sources, sentence overlap, limits, exclusions and exact page provenance.')
