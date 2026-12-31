import test from 'node:test';
import assert from 'node:assert/strict';
import { countText, prepareText, formatText, PLAIN_CHAT_PROFILE } from '../src/lib/text-formatter/formatter.ts';
import { labels } from '../src/lib/text-formatter/i18n.ts';

const f=(text,opts={})=>formatText(text,{limit:900,numberMessages:true,normalize:true,...opts});
function invariant(result,limit){
  assert.ok(result.messages.every(m=>m.count===m.text.length && m.count<=limit));
  assert.equal(result.messages.map(m=>m.body).join(''),result.text);
}
test('empty, whitespace-only and normalized-invisible-only inputs produce no messages',()=>{
  for(const s of ['', ' \n\t','\u200b\ufeff'])assert.equal(f(s).messages.length,0);
});
test('short text is unchanged without a numbering prefix',()=>{
  const text='¡Hola, Edu!\nOlá, français: déjà. »';
  const r=f(text);assert.equal(r.messages[0].text,text);assert.equal(r.warnings.length,0);
});
test('900 UTF-16 units exactly fit a single message',()=>{
  const r=f('a'.repeat(900));assert.equal(r.messages.length,1);assert.equal(r.messages[0].count,900);
});
test('901 characters split into numbered messages, headers included',()=>{
  const r=f('a'.repeat(901));invariant(r,900);assert.equal(r.messages.length,2);
  assert.match(r.messages[0].text,/^\[1\/2\]\n/);assert.match(r.messages[1].text,/^\[2\/2\]\n/);
  assert.equal(r.splitWithinWord,true);
});
test('multi-digit numbering is counted after splitting',()=>{
  const r=f('word '.repeat(400),{limit:50});invariant(r,50);assert.ok(r.messages.length>=10);
  r.messages.forEach((m,i)=>assert.ok(m.text.startsWith('['+(i+1)+'/'+r.messages.length+']\n')));
});
test('numbering disabled uses the full configured capacity',()=>{
  const r=f('X'.repeat(1800),{numberMessages:false});invariant(r,900);
  assert.deepEqual(r.messages.map(m=>m.count),[900,900]);assert.ok(!r.messages[0].text.startsWith('['));
});
test('paragraph and line breaks stay intact in message bodies',()=>{
  const r=f('First paragraph.\n\nSecond paragraph.\nThird line.\n\nLast part.',{limit:35,numberMessages:false});
  invariant(r,35);assert.ok(r.messages[0].body.endsWith('\n\n'));
});
test('word boundaries are preferred even near start of a message',()=>{
  const r=f('short '+'x'.repeat(23),{limit:25,numberMessages:false});
  invariant(r,25);assert.equal(r.messages[0].body,'short ');assert.equal(r.splitWithinWord,false);
});
test('long indivisible blocks split without character loss',()=>{
  const r=f('x'.repeat(1000),{limit:50});invariant(r,50);assert.equal(r.splitWithinWord,true);
});
test('typographic arrows, ellipsis, quotes, dash and bullet normalize',()=>{
  const r=prepareText('“Hola” → ‘yes’ — … •');
  assert.equal(r.text,'"Hola" -> \'yes\' - ... -');assert.equal(r.warnings.length,0);
  assert.equal(r.changes.reduce((s,c)=>s+c.count,0),8);
});
test('spaces and selected invisible marks normalize; letters remain intact',()=>{
  const r=prepareText('á\u00a0ç\u202fê\u200b\ufeff\u00ad\u2060!');
  assert.equal(r.text,'á ç ê!');assert.equal(r.changes.length,6);
});
test('line endings normalize even with optional replacements off',()=>{
  const r=prepareText('a\r\nb\rc',false);assert.equal(r.text,'a\nb\nc');assert.equal(r.changes.length,2);
});
test('normalization can be disabled; known symbols remain flagged',()=>{
  const r=f('A → B\u200b',{normalize:false});assert.equal(r.text,'A → B\u200b');assert.equal(r.changes.length,0);
  assert.ok(r.warnings.some(x=>x.character==='→'));assert.ok(r.warnings.some(x=>x.character==='\u200b'));
});
test('unknown symbols and joiners are flagged but not removed',()=>{
  const s='👩‍🔬 漢字';
  const r=f(s);assert.equal(r.text,s);assert.ok(r.warnings.some(x=>x.character==='\u200d'));
});
test('emoji and combining graphemes stay intact across boundaries',()=>{
  const grapheme='👩‍🔬'; const text=grapheme.repeat(10)+'e\u0301'.repeat(10);
  const r=f(text,{limit:20,numberMessages:false});invariant(r,20);
  assert.ok(r.messages.every(m=>!m.body.startsWith('\u200d')&&!m.body.startsWith('\u0301')&&!m.body.endsWith('\u200d')));
});
test('UTF-16 and code point counting are explicit',()=>{
  assert.equal(countText('😀'),2);assert.equal(countText('😀','codepoint'),1);
  const r=f('😀'.repeat(10),{limit:5,numberMessages:false,countUnit:'codepoint'});
  assert.equal(r.messages.length,2);assert.ok(r.messages.every(m=>m.count===5));
});
test('single grapheme cannot be truncated to satisfy a too-small limit',()=>{
  assert.throws(()=>f('👩‍🔬',{limit:2}),/GRAPHEME_TOO_LONG/);
  assert.throws(()=>f('a'.repeat(10),{limit:5}),/LIMIT_TOO_SMALL/);
});
test('invalid limits are rejected',()=>{
  for(const limit of [0,-5,1.5,NaN,Infinity,10001])assert.throws(()=>f('hello',{limit}),/INVALID_LIMIT/);
});
test('replacement counts are grouped and source is not mutated',()=>{
  const s='A → B → C';const r=f(s);assert.equal(r.changes.find(x=>x.from==='→').count,2);assert.equal(r.inputCount,s.length);
  assert.equal(r.normalizedCount,r.text.length);assert.equal(s,'A → B → C');
});
test('profiles can be supplied independently of the game or UI',()=>{
  const profile={replacements:{'#':'*'},suspicious:c=>c==='?'};
  const r=f('a#b? →',{profile});assert.equal(r.text,'a*b? →');assert.deepEqual(r.warnings,[{character:'?',count:1}]);
  assert.ok(Object.isFrozen(PLAIN_CHAT_PROFILE.replacements));
});
test('numbering overhead remains safe at 9/10 and 99/100 boundaries',()=>{
  for(const length of [180,181,198,200,1400,1600,2000,3100]){
    const r=f('x'.repeat(length),{limit:20});invariant(r,20);
  }
});
test('varied limits and mixed text obey reconstruction and capacity invariants',()=>{
  const text=('One \n\nTwo 😀 → élève. '.repeat(80))+'END';
  for(const limit of [20,21,30,50,100,900]) for (const numberMessages of [false,true]) invariant(f(text,{limit,numberMessages}),limit);
});
test('all four interface dictionaries contain same nonempty keys',()=>{
  for(const l of ['en','es','pt','fr']){
    assert.deepEqual(Object.keys(labels[l]).sort(),Object.keys(labels.en).sort());
    assert.ok(Object.values(labels[l]).every(v=>typeof v==='string'&&v.trim()));
  }
});
