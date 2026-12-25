import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {choices,decode,featured,forGrid,link,matchesNotice,seasons} from '../web/season.mjs';

const body=readFileSync(new URL('../web/data.js',import.meta.url),'utf8').split('WHALES=')[1].trim().replace(/;$/,'');
const notices=JSON.parse(body).notices;
const books=seasons(notices);
const book=books.get('2026');
const series=book.get('GZ40');

test('GZ40 counts each DFO publication once and excludes repeated starts in annexes',()=>{
  const rows=series.filter(i=>i.record.issued<='2026-11-16');
  assert.deepEqual(rows.map(i=>i.id),['0603','0617','0708','0810','0813','0831','0915','0928','1102'].map(s=>s+'-eng'));
  assert.deepEqual(rows.map(i=>i.kinds),rows.map((_,i)=>[i%2?'revocation':'temporary']));
  assert.match(rows[0].starts[0].start,/June 6, 2026/);
  assert.ok(notices.find(r=>r.issued==='2026-06-04').starts.some(s=>s.grids.whole?.includes('GZ40')));
  assert.ok(rows.filter(i=>i.kinds.includes('revocation')).every(i=>!i.starts.length));
  const capture=seasons(notices.filter(r=>r.issued<='2026-11-16')).get('2026');
  assert.equal(capture.size,343);
  assert.equal([...capture.values()].filter(list=>list.length>=9).length,1);
});

test('A grid matches its own changes even when the same notice announces others',()=>{
  const mixed=series[1].record;
  assert.ok(matchesNotice(mixed,'','seasonal'));
  assert.ok(matchesNotice(mixed,'GZ40','revocation'));
  assert.equal(matchesNotice(mixed,'GZ40','seasonal'),false);
  assert.equal(matchesNotice(mixed,'GZ40','revocation','2025'),false);
  const plan=book.get('GV38').find(i=>i.record.issued==='2026-10-22');
  assert.deepEqual(forGrid(plan.record,'GV38'),['planned_revocation']);
  assert.ok(!matchesNotice(plan.record,'GV38','revocation'));
});

test('Expanded archive accepts a second year, two notices in one day and duplicate input',()=>{
  const r={issued:'2027-04-08',notice_type:'temporary|seasonal',temporary_grids:'ZZ01 ZZ01',seasonal_grids:'ZZ01',source_url:'https://example.org/0408-eng.html'};
  const second={...r,source_url:'https://example.org/0408-b-eng.html'};
  const expanded=seasons([...notices,r,r,second]);
  assert.equal(expanded.get('2027').get('ZZ01').length,2);
  const parsed=decode('#year=2027&grid=ZZ01&view=replay&notice=0408-b-eng',expanded);
  assert.equal(parsed.index,1);
  assert.equal(parsed.open,true);
  assert.equal(parsed.invalid,false);
  assert.equal(decode('#grid=bad&year=2026&view=replay',books).open,false);
  assert.equal(decode('#year=2026&grid=GZ40&notice=missing',books).invalid,true);
});

test('All featured and unfeatured codes can play, with stable deep links',()=>{
  for(const code of featured) assert.ok(book.has(code));
  for(const [year,book] of books) for(const [code,items] of book) {
    for(const [index,item] of items.entries()) {
      const selected=decode(link(year,code,true,item),books);
      assert.deepEqual(selected,{year,code,index,map:true,open:true,invalid:false});
    }
  }
  for(let n=1;n<=100;n++) {
    const options=choices(n);
    assert.equal(new Set(options).size,3);
    assert.ok(options.includes(n));
    assert.ok(options.every(v=>Number.isInteger(v)&&v>0));
  }
});
