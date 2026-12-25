// Example grids, in order. Every named grid remains playable.
export const featured=['GZ40','HE48','HA44','GV38','HD54'];
export const interval=2100;

export const actions={
  temporary:['Temporary restriction','Limit'],
  seasonal:['Seasonal restriction','Season'],
  revocation:['Revocation','Lift'],
  planned_revocation:['Planned revocation','Planned']
};

export const types = r => [...new Set(r.notice_type.split('|'))];
export const named = (r,kind) => (r[kind+'_grids']||'').split(/\s+/).filter(Boolean);
export const grids = r => [...new Set(Object.keys(r).filter(k=>k.endsWith('_grids'))
  .flatMap(k=>named(r,k.slice(0,-6))))];

export function forGrid(r,code) {
  return types(r).filter(kind=>named(r,kind).includes(code));
}

export function matchesNotice(r,code,kind,year='') {
  if (year && r.issued.slice(0,4)!==year) return false;
  const available=code ? forGrid(r,code) : types(r);
  return kind ? available.includes(kind) : available.length>0;
}

// A repeating annex is not a second heading. Keep a multi-action notice
// on a single calendar tile, even if the same code appears twice.
export function seasons(notices) {
  const result=new Map(), seen=new Set();
  for(const r of notices.slice().sort((a,b)=>a.issued.localeCompare(b.issued))) {
    if(seen.has(r.source_url)) continue;
    seen.add(r.source_url);
    const year=r.issued.slice(0,4);
    for(const code of grids(r)) {
      const kinds=forGrid(r,code);
      if (!kinds.length) continue;
      if (!result.has(year)) result.set(year,new Map());
      const book=result.get(year);
      if (!book.has(code)) book.set(code,[]);
      const starts=kinds.includes('temporary') ? (r.starts||[]).filter(item=>
        Object.values(item.grids).some(codes=>codes.includes(code))) : [];
      book.get(code).push({record:r,kinds,starts,id:r.source_url.split('/').at(-1).replace(/\.html$/,'')});
    }
  }
  return result;
}

export function choices(count) {
  // Keep the correct count and two distinct positive alternatives.
  const jump=Math.max(1,Math.round(count/3));
  const position=count%3===0 ? 2 : count%3===1 ? 0 : 1;
  const first=Math.max(1,count-position*jump);
  return [first,first+jump,first+2*jump];
}

export function decode(hash,books) {
  const p=new URLSearchParams(hash.replace(/^#/,''));
  const year=books.has(p.get('year'))?p.get('year'):[...books.keys()].at(-1);
  const book=books.get(year);
  if (!book) return null;
  const wanted=(p.get('grid')||'').toUpperCase();
  const code=book.has(wanted)?wanted:featured.find(k=>book.has(k))||book.keys().next().value;
  const items=book.get(code);
  const index=p.has('notice')?items.findIndex(item=>item.id===p.get('notice')):0;
  const invalid=(p.has('year')&&year!==p.get('year')) || (p.has('grid')&&code!==wanted) || index<0;
  return {year,code,index:Math.max(0,index),map:p.has('notice'),invalid,open:!invalid&&p.get('view')==='replay'};
}

export function link(year,code,open,item) {
  const p=new URLSearchParams({grid:code,year,view:open?'replay':'guess'});
  if(open&&item) p.set('notice',item.id);
  return '#'+p;
}
