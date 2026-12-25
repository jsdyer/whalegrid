import {types, grids, matchesNotice, forGrid, seasons} from './season.mjs';
import {setup} from './replay.mjs';
const $=id=>document.getElementById(id);
const num=n=>n.toLocaleString('en-CA',{maximumFractionDigits:2});
const date=s=>new Date(s.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const unique=xs=>[...new Set(xs)];
function opts(id,values,selected){const el=$(id);el.replaceChildren(...values.map(x=>Array.isArray(x)?new Option(x[1],x[0]):new Option(x,x)));if(selected!=null)el.value=selected}
function node(tag,text='',cls=''){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function lines(a,b){let n=node('div','','line');n.append(a,b);return n}
function fill(x){const rail=node('div','','rail'),bar=node('span');bar.style.width=Math.max(0,Math.min(100,x))+'%';rail.append(bar);return rail}
function download(file,rows){
 const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=node('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function draw(parent,name,attributes,text=''){const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attributes))el.setAttribute(k,v);el.textContent=text;parent.append(el);return el}
const {notices:all,geom,coast}=WHALES;
const labels={temporary:'Temporary restriction',seasonal:'Seasonal restriction',revocation:'Revocation',planned_revocation:'Planned revocation',area_revocation:'Area-wide revocation',traffic_measures:'Traffic measures',fishery_measures:'Fishing measures',marine_activation:'Vessel restriction activated',marine_repeal:'Vessel order repealed',unclassified:'Review notice'};
const names=unique(all.flatMap(grids)).sort();
opts('issueYear',[['','All years'],...unique(all.map(r=>r.issued.slice(0,4))).reverse()]);
opts('grid',[['','All grids'],...names]);
opts('action',[['','All changes'],...unique(all.flatMap(types)).map(t=>[t,labels[t]])]);
const selected=()=>$('notice').value===''?null:all[+$('notice').value];
const project=([lon,lat])=>[+(310+(lon+62)*46).toFixed(2),+(285-(lat-46.5)*66).toFixed(2)];
const path=points=>'M'+points.map(project).join('L');
const chart=$('chart');
for(let lon=-68;lon<-55;lon+=2)draw(chart,'path',{d:path([[lon,42],[lon,51]]),stroke:'#295b77'});
for(let lat=43;lat<51;lat+=2)draw(chart,'path',{d:path([[-69,lat],[-55,lat]]),stroke:'#295b77'});
for(const land of coast)draw(chart,'path',{d:path(land)+'Z',fill:'#75b7ac'});
for(const [s,x,y] of [['Québec',-65.4,50.28],['N.B.',-66.2,46.62],['P.E.I.',-63.12,46.29],['Nova Scotia',-63.8,45.11],['N.L.',-56.55,48.53],['Gulf of',-60.5,48.23],['St. Lawrence',-60.5,47.92],['Atlantic Ocean',-59,44]]){
 const [a,b]=project([x,y]);draw(chart,'text',{x:a,y:b,fill:'#fff','text-anchor':'middle',stroke:'#0b4357','stroke-width':4,'paint-order':'stroke','font-weight':600,'font-size':17},s);
}
const base=chart.cloneNode(true);
base.removeAttribute('id');
base.setAttribute('aria-label','Coastline and all available GPX tracks from the selected DFO notice');
function boundaries(svg,r) {
  for(const k of r.lines||[]) draw(svg,'path',{d:path(geom[k]),stroke:'#ffb07f',fill:'none','stroke-width':3,'stroke-linejoin':'round'});
}
const overlay=draw(chart,'g',{});
let matches=[];
function select(r){$('notice').value=all.indexOf(r);show()}
function filter(target=selected()){
 const code=$('grid').value,kind=$('action').value;
 matches=all.filter(r=>matchesNotice(r,code,kind,$('issueYear').value));
 const relevant=r=>code?forGrid(r,code):types(r);
 $('actionLabel').textContent=code?'Change for '+code:'Type of change';
 opts('notice',matches.map(r=>[all.indexOf(r),date(r.issued)+' · '+relevant(r).map(t=>labels[t]).join(' + ')]));
 $('notice').disabled=!matches.length;
 $('export').disabled=!matches.length;
 $('follow').hidden=!code||!matches.length;
 $('season').replaceChildren();
 let month,group;
 for(const r of matches){
  if(month!==r.issued.slice(0,7)){
   month=r.issued.slice(0,7);group=node('div');const row=node('div');
   row.append(node('strong',date(r.issued).split(' ')[0]+' '+month.slice(0,4)),group);$('season').append(row)
  }
  const title=date(r.issued)+' · '+relevant(r).map(t=>labels[t]).join(', ');
  const b=node('button',r.issued.slice(-2),relevant(r).length>1?'multiple':'');
  b.setAttribute('aria-label',title);b.title=title;b.dataset.id=all.indexOf(r);
  b.onclick=()=>{select(r);$('notice').focus()};group.append(b)
 }
 $('count').textContent=matches.length?matches.length+' matching notices · '+date(matches[0].issued)+' to '+date(matches.at(-1).issued):'No notice matches both filters. Try another grid or clear the filters.';
 if(matches.length)select(matches.includes(target)?target:matches[0]);else show();
}
function show(){
 const r=selected(),i=matches.indexOf(r);
 $('before').disabled=i<=0;$('after').disabled=i<0||i===matches.length-1;
 $('result').textContent=matches.length?date(r.issued):'No matching notices';
 overlay.replaceChildren();$('changes').replaceChildren();$('times').replaceChildren();
 $('review').textContent='';$('extent').textContent='';$('source').hidden=!matches.length;$('gpx').hidden=true;
 if(!matches.length)return;
 for(const b of $('season').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.id===$('notice').value);
 boundaries(overlay,r);
 $('extent').textContent=r.lines?.length?r.lines.length+' mapped track segment'+(r.lines.length===1?'':'s')+' in this file.':'No fishing boundary tracks mapped for this notice. See the source for details.';
 for(const t of types(r)){
  const codes=(r[t+'_grids']||'').split(' ').filter(Boolean);
  $('changes').append(node('h3',labels[t]+(codes.length?' · '+codes.length:'')));
  const p=node('p','','codes');codes.forEach(c=>p.append(node(c===$('grid').value?'mark':'span',c),' '));$('changes').append(p)
 }
 for(const s of r.starts||[]){
  const box=node('div','','highlight');
  const starts=Object.values(s.grids).flat();
  const current=starts.some(code=>r.temporary_grids.split(' ').includes(code));
  box.append(node('strong',(current?'Listed start · ':'Other timing in the annex · ')+s.start+(s.adt?' ADT':'')));
  for(const [key,codes] of Object.entries(s.grids))box.append(node('p',({part:'Part of',whole:'Whole grids',other:'Listed grids'})[key]+' · '+codes.join(', ')));
  if(s.hours)box.append(node('p',s.hours+' hours of '+(s.weather?'weather-related delay.':'advance notice.')));
  $('times').append(box)
 }
 $('review').textContent=(r.review?r.review+'. ':'')+'Publication and effective dates can differ. Read the full notice for all changes.';
 $('source').href=r.source_url;
 if(r.gpx){$('gpx').href=r.gpx;$('gpx').hidden=false}
}
const ranks=names.map(c=>[c,all.filter(r=>grids(r).includes(c)).length]).sort((a,b)=>b[1]-a[1]);
for(const [c,n]of ranks.slice(0,12)){
 const b=node('button');b.append(lines(node('strong',c),node('span',n)),fill(100*n/ranks[0][1]));
 b.onclick=()=>{$('issueYear').value='';$('grid').value=c;$('action').value='';filter(null);$('grid').focus()};$('common').append(b)
}
$('coverage').textContent=all.length+' notices, '+names.length+' named grids and '+all.filter(r=>r.lines?.length).length+' mapped files. Index checked '+date(WHALES.checked)+'. Grid mentions come from notice headings, with flagged corrections checked against the document.';
$('issueYear').onchange=$('grid').onchange=$('action').onchange=()=>filter();
$('notice').onchange=show;
$('before').onclick=()=>select(matches[matches.indexOf(selected())-1]);
$('after').onclick=()=>select(matches[matches.indexOf(selected())+1]);
function story(day){$('issueYear').value='';$('grid').value='';$('action').value='';filter(all.find(r=>r.issued===day))}
$('weather').onclick=()=>story('2026-04-29');
$('multi').onclick=()=>story('2026-10-08');
$('clear').onclick=()=>story(selected()?.issued);
$('export').onclick=()=>{const fields=['issued','selected_grid','selected_grid_action','notice_type','temporary_grids','seasonal_grids','revocation_grids','planned_revocation_grids','source_url','gpx','review'];download('whale-notices.csv',[fields,...matches.map(r=>{
  const code=$('grid').value;
  const row={...r,selected_grid:code,selected_grid_action:code?forGrid(r,code).join('|'):''};
  return fields.map(k=>row[k]);
 })])};
story('2026-04-29');

function focusArchive() {
 $('archive').focus({preventScroll:true});
 $('archive').scrollIntoView({block:'start'});
}
setup({
 notices:all,
 map:r=>{
   const svg=base.cloneNode(true);
   boundaries(svg,r);
   return svg;
 },
 inspect:(year,code,r)=>{
   $('issueYear').value=year;
   $('grid').value=code;
   $('action').value='';
   filter(r);
   focusArchive();
 },
 archive:()=>{story(selected()?.issued);focusArchive();}
});
$('follow').onclick=()=>{
 const code=$('grid').value;
 if(!code || !matches.length) return;
 const r=selected(), year=r.issued.slice(0,4);
 const items=seasons(all).get(year).get(code);
 const item=items.find(i=>i.record===r);
 location.hash=new URLSearchParams({grid:code,year,view:'replay',notice:item.id}).toString();
 $('voyage').scrollIntoView({block:'start'});
};
