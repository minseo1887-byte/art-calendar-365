"""Connect a reviewed Met candidate to the owner-only review build."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('stage', type=Path)
parser.add_argument('--confirm-accession', required=True)
args = parser.parse_args()

candidate = json.loads((args.stage / 'candidate.json').read_text())
expected = json.loads((ROOT / 'image-source-checks.json').read_text())[candidate['workId']]
image = candidate['image']
if (args.confirm_accession != expected['accessionNumber']
    or image['source'] != expected['expectedImageUrl']
    or candidate['dateKey'] != expected['dateKey']
    or image['status'] != 'approved'):
    parser.error('The selected manual accession, work ID, date or image does not match.')
original = args.stage / image['source'].rsplit('/', 1)[-1]
if hashlib.sha256(original.read_bytes()).hexdigest() != (args.stage / 'original.sha256').read_text().strip():
    parser.error('The staged original does not match its recorded hash.')
names = [expected['fileName'], Path(expected['fileName']).stem + '-thumb.webp']
paths = [args.stage / name for name in names]
if [image[k] for k in ('url', 'thumbnailUrl')] != ['/artworks/' + name for name in names] or not all(p.is_file() for p in paths):
    parser.error('The reviewed derivatives must match the configured file names.')
archive = ROOT / 'image-originals' / candidate['workId']
archive.mkdir(parents=True, exist_ok=True)
for path in [original, args.stage / 'original.sha256']:
    shutil.copyfile(path, archive / path.name)
for path in paths:
    shutil.copyfile(path, ROOT / 'dist' / 'artworks' / path.name)
registry = ROOT / 'dist/data/review-image-licenses.json'
data = json.loads(registry.read_text())
data['works'] = [r for r in data['works'] if r['workId'] != candidate['workId']] + [candidate]
temporary = registry.with_suffix('.tmp')
temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
temporary.replace(registry)
