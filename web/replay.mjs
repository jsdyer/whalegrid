import {actions, choices, decode, featured, interval, link, seasons} from './season.mjs';

const $=id=>document.getElementById(id);
const set=(id,value)=>$(id).textContent=value;
const button=(text,click)=>{
  const b=document.createElement('button');
  b.textContent=text;
  b.onclick=click;
  return b;
};
const month=day=>new Date(day+'T12:00Z').toLocaleDateString('en-CA',{month:'short',timeZone:'UTC'});
const title=kind=>actions[kind]?.[0]||kind;
const sourceDate=day=>month(day)+' '+Number(day.slice(-2));
const label=item=>sourceDate(item.record.issued)+' · '+item.kinds.map(title).join(' + ');

export function setup({notices,inspect,archive,map}) {
  const books=seasons(notices);
  if (!books.size) return;
  const area=$('area'),year=$('year');
  for (const y of [...books.keys()].reverse()) year.add(new Option(y,y));
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let items,book,index,open,timer;
  const shareURL=()=>link(year.value,area.value,open,$('atlas').hidden ? null : items[index]);
  function save() {
    if (location.hash!==shareURL()) history.replaceState(null,'',shareURL());
    set('copied','');
  }
  function stop() {
    clearInterval(timer);
    timer=null;
    set('run',still.matches?'Step season':'▶ Play season');
  }
  function paint(position,animated=false) {
    index=position;
    const item=items[index],r=item.record;
    for(const [i,b] of [...$('calendar').children].entries()) {
      b.setAttribute('aria-pressed',String(i===index));
      b.classList.toggle('past',i<index);
    }
    $('back').disabled=index===0;
    $('forward').disabled=index===items.length-1;
    $('read').href=r.source_url;
    set('event',`${index+1} / ${items.length} · ${label(item)}`);
    const start=item.starts[0];
    let note='This is the publication date. Check the notice for effective times.';
    if(start) {
      const scope=start.grids?.part?.includes(area.value)?'Part of '+area.value:area.value;
      note=`${scope} · Listed start ${start.start}${start.adt?' ADT':''}`;
    } else if (item.kinds.includes('planned_revocation')) {
      note='DFO announced a plan to lift a restriction. This entry does not confirm it took effect.';
    } else if (item.kinds.includes('revocation')) {
      note='DFO announced a restriction would be lifted. See the notice for the exact waters and times.';
    } else if (item.kinds.includes('seasonal')) {
      note='The notice lists a restriction for the season. See the original for the area and exceptions.';
    }
    set('timing',note);
    if (animated || index!==0) {
      $('atlas').replaceChildren(map(r));
      $('atlas').hidden=false;
      $('ocean').setAttribute('hidden','');
      set('scene-label',r.lines?.length?'Orange lines · All boundaries in this notice file':'No fishing boundaries mapped for this notice');
    } else {
      $('atlas').hidden=true;
      $('ocean').removeAttribute('hidden');
      set('scene-label','North Atlantic right whale · Illustration');
    }
    save();
  }
  function seek(i) {stop();paint(i,true);}
  function replay(at,guess=null,showMap=false) {
    open=true;
    const count=items.length;
    const verdict=guess===null?'':guess===count?'You got it! ':`You guessed ${guess}. `;
    set('question',count+' notice'+(count===1?'':'s')+' named '+area.value);
    const frequencies=new Map();
    for(const item of items) for(const t of item.kinds) frequencies.set(t,(frequencies.get(t)||0)+1);
    const summary=[...frequencies].map(([t,n])=>{
      const what=({temporary:'temporary restriction',seasonal:'seasonal restriction',revocation:'revocation',planned_revocation:'planned revocation'})[t]||t;
      return n+' '+what+(n===1?'':'s');
    });
    set('finding',verdict+summary.join(' · '));
    const same=[...book.values()].filter(entries=>entries.length===count).length;
    const frequency=same===1 ? 'Only '+area.value+' appeared this often.' :
      same+' of '+book.size+' grids had this count.';
    const most=Math.max(...[...book.values()].map(entries=>entries.length));
    set('context',same===1&&count===most?'Most mentions among '+book.size+' named grids.':frequency);
    $('calendar').replaceChildren(...items.map((item,i)=>{
      const b=button(sourceDate(item.record.issued),()=>seek(i));
      b.className=item.kinds[0];
      const type=document.createElement('span');
      type.textContent=item.kinds.map(k=>actions[k]?.[1]||k).join(' + ');
      b.append(type);
      b.setAttribute('aria-label',label(item));
      return b;
    }));
    $('answer').hidden=$('retry').hidden=false;
    $('ask').hidden=true;
    document.querySelector('.references').hidden=false;
    $('run').disabled=items.length===1;
    paint(at,showMap);
  }
  function reveal(guess) {
    replay(0,guess);
    $('question').focus({preventScroll:true});
    $('question').scrollIntoView({block:'nearest'});
  }
  function load({year:y,code,index:i=0,invalid=false,open:answer=false,map:showMap=false}) {
    stop();
    book=books.get(y);
    year.value=y;
    const codes=[...book.keys()].sort();
    area.replaceChildren(...codes.map(c=>new Option(c,c)));
    area.value=code;
    items=book.get(code);
    $('fallback').hidden=!invalid;
    if(invalid) set('fallback','That record is unavailable. Showing a grid in this archive.');
    if(answer) {replay(i,null,showMap);return;}
    index=0;
    open=false;
    $('ask').hidden=false;
    document.querySelector('.references').hidden=$('answer').hidden=$('atlas').hidden=$('retry').hidden=true;
    $('ocean').removeAttribute('hidden');
    set('scene-label','North Atlantic right whale · Illustration');
    set('question',`How many notices named ${code} in ${y}?`);
    set('event',year.value+' · '+book.size+' named grids');
    set('timing','Count each right whale fishing notice once, even when it names several places.');
    $('choices').replaceChildren(...choices(items.length).map(n=>button(String(n),()=>reveal(n))));
    save();
  }
  function play(code) {
    load({year:year.value,code});
    $('question').focus({preventScroll:true});
    $('question').scrollIntoView({block:'nearest'});
  }
  function next(random) {
    const available=[...book.keys()].filter(code=>code!==area.value);
    const examples=featured.filter(code=>book.has(code));
    const sequence=examples.length>1?examples:[...book.keys()];
    const chosen=random ? available[Math.floor(Math.random()*available.length)] :
      sequence[(sequence.indexOf(area.value)+1)%sequence.length];
    play(chosen||available[0]||area.value);
  }
  $('shuffle').onclick=()=>next(true);
  $('next-round').onclick=()=>next(false);
  area.onchange=()=>load({year:year.value,code:area.value,open});
  year.onchange=()=>{
    const b=books.get(year.value);
    load({year:year.value,code:b.has(area.value)?area.value:[...b.keys()].sort()[0],open});
  };
  $('back').onclick=()=>seek(index-1);
  $('forward').onclick=()=>seek(index+1);
  $('skip').onclick=()=>reveal(null);
  $('retry').onclick=()=>play(area.value);
  $('run').onclick=()=>{
    if (timer) {stop();return;}
    const step=()=>{
      paint((index+1)%items.length,true);
      if(index===items.length-1) stop();
    };
    if(still.matches) {step();return;}
    set('run','Ⅱ Pause');
    timer=setInterval(step,interval);
    if(index===items.length-1) paint(0,true);
    else if ($('atlas').hidden) paint(index,true);
    else step();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
  still.addEventListener('change',stop);
  $('inspect').onclick=()=>{stop();inspect(year.value,area.value,items[index].record);};
  $('see-all').onclick=e=>{e.preventDefault();stop();archive();};
  $('share').onclick=async()=>{
    stop();
    const url=new URL(shareURL(),location.href);
    try {await navigator.clipboard.writeText(url.href);set('copied','Link copied');}
    catch {set('copied',url.href);}
  };
  $('question').tabIndex=-1;
  $('voyage').hidden=false;
  function restore() {
    const hash=location.hash;
    load(decode(hash,books));
    if(hash==='#archive') archive();
  }
  window.addEventListener('hashchange',restore);
  restore();
}
