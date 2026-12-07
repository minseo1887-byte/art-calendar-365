"""Fetch one curated Met Open Access record and stage uncropped WebP derivatives."""
import argparse
import hashlib
import io
import json
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OPEN_ACCESS = 'https://www.metmuseum.org/hubs/open-access'


def fetch(url, allowed_host):
    if (urlsplit(url).scheme, urlsplit(url).hostname) != ('https', allowed_host):
        raise ValueError('Expected an official HTTPS Met address')
    with urlopen(url, timeout=25) as response:
        if urlsplit(response.url).hostname != allowed_host:
            raise ValueError('Unexpected redirect')
        return response.read(30_000_001)


def prepare(expected, stage):
    api = f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{expected['objectID']}"
    record = json.loads(fetch(api, 'collectionapi.metmuseum.org'))
    for field in ('objectID', 'accessionNumber', 'title', 'artistDisplayName', 'objectDate', 'objectURL'):
        if record.get(field) != expected[field]:
            raise ValueError(f'Met metadata mismatch: {field}')
    if record.get('isPublicDomain') is not True or not record.get('primaryImage'):
        raise ValueError('Met Open Access image unavailable')
    source = record['primaryImage']
    if source != expected['expectedImageUrl']:
        raise ValueError('The Met image file changed. Recheck the specific image.')
    raw = fetch(source, 'images.metmuseum.org')
    if len(raw) > 30_000_000:
        raise ValueError('Image exceeds 30 MB')
    with Image.open(io.BytesIO(raw)) as original:
        original.load()
        if original.format != 'JPEG' or original.getexif().get(274, 1) != 1:
            raise ValueError('Expected upright Met JPEG')
        stage.mkdir(parents=True, exist_ok=True)
        (stage / Path(urlsplit(source).path).name).write_bytes(raw)
        stem = Path(expected['fileName']).stem
        outputs = {}
        for label, limit, suffix in [('thumbnailUrl', 600, '-thumb.webp'), ('url', 1800, '.webp')]:
            image = original.copy()
            image.thumbnail((limit, limit), Image.Resampling.LANCZOS)
            name = stem + suffix
            image.save(stage / name, 'WEBP', quality=88, method=6, icc_profile=original.info.get('icc_profile'))
            outputs[label] = '/artworks/' + name
        manifest = {
            'workId': expected['workId'], 'dateKey': expected['dateKey'],
            'image': {
                'status': 'approved', 'source': source, 'rightsSource': OPEN_ACCESS,
                'license': 'CC0 · The Met Open Access',
                'credit': f"The Metropolitan Museum of Art · {record['creditLine']}",
                **outputs,
            },
        }
        (stage / 'candidate.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
        (stage / 'original.sha256').write_text(hashlib.sha256(raw).hexdigest() + '\n')
        print(f"Staged {expected['workId']} from {original.size}; review before connecting")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work_id')
    parser.add_argument('stage', type=Path)
    args = parser.parse_args()
    expected = json.loads((ROOT / 'image-source-checks.json').read_text())[args.work_id]
    prepare(expected, args.stage)
