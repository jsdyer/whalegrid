"""Append versioned DFO notice facts and linked fishing tracks without storing notice prose."""
import re, html, hashlib, json, datetime as dt, time
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import subprocess

def clean(t):
    return ' '.join(html.unescape(re.sub(r'<[^>]*>', ' ', t)).split())

def read(url,cache):
    u=urlsplit(url)
    if u.scheme!='https' or u.netloc!='www.dfo-mpo.gc.ca':
        raise ValueError('Review new DFO host')
    if cache:
        p=cache/u.path.split('/')[-1]
        raw=p.read_bytes()
        stamp=dt.datetime.fromtimestamp(p.stat().st_mtime,dt.timezone.utc)
    else:
        time.sleep(.25)
        raw = subprocess.check_output(['curl', '-fsSL', '--proto', '=https', '--max-time', '90', '--retry', '2', '--max-filesize', '7000000', url])
        stamp=dt.datetime.now(dt.timezone.utc)
    meta=dict(url=url,sha256=hashlib.sha256(raw).hexdigest(),retrieved_utc=stamp.isoformat(timespec='seconds'))
    return raw.decode('utf-8-sig'),meta

def extract(text):
    dates=[]
    for m in re.finditer(r'will commence on\s*(.*?)</p>\s*<ul[^>]*>(.*?)</ul>\s*<p>(.*?)</p>',text,re.I|re.S):
        start,grids,delay=map(clean,m.groups())
        if not re.fullmatch(r'[A-Za-z]+ \d+, 20\d\d at \d{1,2}:\d\d [ap]\.m\.\s*:?',start): continue
        parsed={}
        for item in re.findall(r'<li[^>]*>(.*?)</li>',m.group(2),re.I|re.S):
            label=clean(item).lower()
            kind='whole' if label.startswith('full grid') else 'part' if label.startswith('portion of grid') else 'other'
            parsed.setdefault(kind,[]).extend(re.findall(r'\b[A-Z]{2}\d{2}\b',clean(item)))
        hours=re.search(r'\b(\d+)[ -]hour',delay)
        if any(parsed.values()):
            dates.append(dict(start=start.rstrip(' :'),grids=parsed,hours=int(hours[1]) if hours else None,
                              weather='weather' in delay.lower(),adt='Atlantic Daylight Time' in text))
    return dates

def tracks(raw):
    raw=re.sub(r'(<trkpt) lon="([^"]+)" lat="([^"]+)"',r'\1 lat="\3" lon="\2"',raw)
    paths=[]
    for seg in re.findall(r'<trkseg>(.*?)</trkseg>',raw,re.S):
        line=[]
        for x,y in re.findall(r'<trkpt\s+lat="([^"]+)"\s+lon="([^"]+)"',seg):
            p=[round(float(y),6),round(float(x),6)]
            if not (-72<p[0]<-45 and 38<p[1]<56): raise ValueError('Check map extent')
            if not line or line[-1]!=p:line.append(p)
        if len(line)>1:paths.append(line)
    if not paths and '<trkpt' in raw: raise ValueError('Unrecognized DFO tracks')
    return paths

def update(rows,folder,cache=None,force=False):
    f=folder/'notices'
    f.mkdir(exist_ok=True)
    seen={json.loads(p.read_text())['notice']['url'] for p in f.glob('*.json')}
    for row in rows:
        url=row['source_url']
        if url in seen and not force:continue
        text,info=read(url,cache)
        data=dict(notice=info,starts=extract(text))
        match=re.search(r'<a[^>]*?href="([^"]+\.gpx)"',text,re.I)
        if match:
            xml,data['gpx']=read(urljoin(url,match[1]),cache)
            if not any(w in row['notice_type'] for w in ['traffic','marine']):
                data['lines']=tracks(xml)
        name=Path(urlsplit(url).path).stem
        digest=hashlib.sha256((info['sha256']+data.get('gpx',{}).get('sha256','')).encode()).hexdigest()[:12]
        p=f/(row['issued']+'-'+name+'-'+digest+'.json')
        if not p.exists(): p.write_text(json.dumps(data,separators=(',',':'))+'\n')
