"""Merge rolling indexes, retain old records and link each to the most recent archived annotation."""
import csv,hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parent
folder=ROOT/'captures'
dest=ROOT/'web' if (ROOT/'web').is_dir() else ROOT
records={}
for file in sorted(folder.glob('check-*.json')):
    meta=json.loads(file.read_text())
    p=folder/meta['file']
    if hashlib.sha256(p.read_bytes()).hexdigest()!=meta['csv_sha256']:raise ValueError(p)
    for row in csv.DictReader(p.open()):
        records[row['source_url']]=row
geom={}
for file in sorted((folder/'notices').glob('*.json')):
    detail=json.loads(file.read_text())
    url=detail['notice']['url']
    if url not in records or records[url].get('checked','')>detail['notice']['retrieved_utc']:continue
    ids=[]
    for line in detail.get('lines',[]):
        pairs=[[round(p[0],4),round(p[1],4)] for p in line]
        key=hashlib.sha256(str(pairs).encode()).hexdigest()[:12]
        geom[key]=pairs
        ids.append(key)
    records[url].update(checked=detail['notice']['retrieved_utc'],starts=detail['starts'],lines=ids,
                      gpx=detail.get('gpx',{}).get('url'))
data=sorted(records.values(),key=lambda r:r['issued'])
xy=[p for line in geom.values() for p in line]
print(len(data),'notices',sum(bool(r.get('lines')) for r in data),'maps',sum(len(r.get('starts',[]))for r in data),'timings')
print('extent',[(min(p[i] for p in xy),max(p[i] for p in xy))for i in [0,1]])
coast=json.loads((folder/'coast.json').read_text())
(dest/'data.js').write_text('const WHALES='+json.dumps(dict(notices=data,checked=meta['captured_utc'],coast=coast,geom=geom),separators=(',',':'))+';\n')
