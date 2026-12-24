"""Save issue dates, links and grid references from the DFO Atlantic right whale notice index."""
import csv
import datetime
import html
import io
import re
from urllib.parse import urljoin, urlparse

URL = 'https://www.dfo-mpo.gc.ca/fisheries-peches/commercial-commerciale/atl-arc/narw-bnan/index-eng.html'
NAME = 'whale-notices'
PERIOD = 'issued'
CODE = re.compile(r'\b[A-Z]{2}[0-9]{2}\b')
KINDS = {
    'temporary': 'temporary prohibited fishing grid(s)',
    'seasonal': 'seasonally prohibited fishing grid(s)',
    'revocation': 'revoke prohibited fishing grid(s)',
    'planned_revocation': 'planned revocation of prohibited fishing grid(s)',
    'area_revocation': 'revoke all prohibited fishing grid(s)',
    'marine_repeal': 'repealed:',
    'marine_activation': 'restricted area activated',
    'traffic_measures': 'traffic management measures',
    'fishery_measures': 'fisheries management measures',
}
PATTERN = re.compile('|'.join(map(re.escape, KINDS.values())), re.I)
LOOKUP = {v: k for k,v in KINDS.items()}

def normalize(data):
    source = data.decode('utf-8-sig')
    rows = []
    seen = set()
    dates = re.findall(r'<td\b[^>]*>\s*(20\d\d-\d\d-\d\d)\s*</td>', source)
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', source, re.I | re.S):
        m = re.search(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>.*?<td\b[^>]*>\s*(20\d\d-\d\d-\d\d)\s*</td>', tr, re.I | re.S)
        if not m:
            continue
        path, title, day = m.groups()
        url = urljoin(URL,html.unescape(path))
        datetime.date.fromisoformat(day)
        if url in seen or urlparse(url).netloc != 'www.dfo-mpo.gc.ca':
            raise ValueError(f'Review duplicate or external notice {url}')
        seen.add(url)
        title = ' '.join(html.unescape(re.sub('<[^>]*>', '', title)).split())
        review = ''
        # The October 8 heading omits the first action. Its body and linked GPX confirm it.
        if path.endswith('/2026/1008-eng.html') and title.startswith('North Atlantic Right Whale - GU38,'):
            title = title.replace(' - GU38,', ' - temporary prohibited fishing grid(s) GU38,')
            review = 'First action checked against notice body'
        markers = list(PATTERN.finditer(title))
        types = []
        groups = {k: [] for k in ('temporary','seasonal','revocation','planned_revocation')}
        for i,match in enumerate(markers):
            kind = LOOKUP[match.group().lower()]
            types.append(kind)
            end = markers[i+1].start() if i+1 < len(markers) else len(title)
            codes = CODE.findall(title[match.end():end])
            if kind in groups:
                groups[kind].extend(codes)
                if not codes:
                    review = 'Check missing grid codes against notice'
        if not types or sum(len(v) for v in groups.values()) != len(CODE.findall(title)):
            review = 'Unrecognized heading or grid action. Check source.'
        rows.append(dict(issued=day, notice_type='|'.join(types) or 'unclassified',
                         **{k+'_grids':' '.join(v) for k,v in groups.items()},
                         review=review, source_url=url))
    if not rows or len(rows) != len(dates):
        raise ValueError('Review changes to the notice table')
    rows = [r for r in rows if r['issued'] >= '2026-01-01']
    if not rows:
        raise ValueError('No dated records since 2026')
    return sorted(rows, key=lambda r:(r['issued'],r['source_url']))

def main():
    import argparse
    import hashlib
    import datetime as dt
    import json
    from pathlib import Path
    import subprocess
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='Use a saved copy of the official source')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parent / 'captures')
    parser.add_argument('--revisit',action='store_true',help='Recheck earlier notice pages and tracks for changes')
    args = parser.parse_args()
    if args.source:
        data = args.source.read_bytes()
        stamp = dt.datetime.fromtimestamp(args.source.stat().st_mtime, dt.timezone.utc)
    else:
        data = subprocess.check_output(['curl', '-fsSL', '--proto', '=https', '--max-time', '90', '--retry', '2', URL])
        stamp = dt.datetime.now(dt.timezone.utc)
    rows = normalize(data)
    buf = io.StringIO(newline='')
    writer = csv.DictWriter(buf, fieldnames=list(rows[0]), lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
    output = buf.getvalue().encode('utf-8')
    digest = hashlib.sha256(output).hexdigest()
    raw_digest = hashlib.sha256(data).hexdigest()
    period = [r[PERIOD] for r in rows]
    meta = dict(source=URL, captured_utc=stamp.isoformat(timespec='seconds'),
                source_sha256=raw_digest, csv_sha256=digest, rows=len(rows),
                first=min(period), last=max(period))
    folder = args.out
    folder.mkdir(exist_ok=True, parents=True)
    csvfile = folder / f'{NAME}-{digest[:12]}.csv'
    meta['file'] = csvfile.name
    if csvfile.exists():
        if csvfile.read_bytes() != output:
            raise ValueError('CSV checksum mismatch. Check the existing file.')
    else:
        with csvfile.open('xb') as f:
            f.write(output)
    report = folder / ('check-' + stamp.strftime('%Y%m%dT%H%M%SZ') + '-' + raw_digest[:12] + '.json')
    if not report.exists():
        report.write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(meta, indent=2))
    if not args.source:
        from details import update
        update(rows,folder,force=args.revisit)

if __name__ == '__main__':
    main()
