import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const data=JSON.parse(read('src/data/events/dark-omens-phases.json'));
test('seven contribution windows fit within the 48-hour event',()=>{
  assert.equal(data.durationHours,48);
  assert.deepEqual(data.phases.map(p=>p.number),[1,2,3,4,5,6,7]);
  for (const [i,p] of data.phases.entries()){
    assert.ok(p.startHour>=0 && p.endHour<=data.durationHours && p.endHour>p.startHour);
    if(i>0) assert.ok(p.startHour>=data.phases[i-1].endHour);
  }
  const total=data.phases.reduce((s,p)=>s+p.endHour-p.startHour,0);
  assert.equal(total,10);
  assert.equal(data.durationHours-total,38);
  assert.equal(data.phases.filter(p=>[4,7].includes(p.number)).reduce((s,p)=>s+p.endHour-p.startHour,0),total/2);
});
test('all four localized guides have ten chapters, correct timeline import and home link',()=>{
  for(const lang of ['en','es','pt','fr']){
    const prefix=lang==='en'?'':lang+'/';
    const dir='src/content/docs/'+prefix;
    const guidePath=dir+'events/dark-omens.mdx';
    const guide=read(guidePath);
    assert.deepEqual([...guide.matchAll(/^## (\d+)\./gm)].map(m=>Number(m[1])),[1,2,3,4,5,6,7,8,9,10]);
    assert.ok(guide.includes('<DarkOmensTimeline lang="'+lang+'" />'));
    const relative=guide.match(/import DarkOmensTimeline from "([^"]+)"/)[1];
    assert.ok(existsSync(new URL(relative,new URL(guidePath,root))));
    assert.ok(read(dir+'index.mdx').includes('./events/dark-omens/'));
    assert.ok(read(dir+'changelog.md').includes('../events/dark-omens/'));
  }
  assert.ok(read('astro.config.mjs').includes("slug: 'events/dark-omens'"));
});
