import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validateBank, validateConfig, assertCompatibleBanks, startSession, answerQuestion, finishSession, getResult, getSessionView } from '../src/lib/evaluation/index.ts';
import { studyConfig, referenceUrl } from '../src/lib/evaluation-ui/helpers.ts';
import { cryptProfile, cryptTopics, cryptReferenceUrl } from '../src/lib/evaluation-ui/profiles.ts';
const read=(lang)=>JSON.parse(readFileSync(new URL('../src/data/evaluation/crypts/'+lang+'.json',import.meta.url)));
const langs=['en','es','pt','fr'];
const banks=Object.fromEntries(langs.map(l=>[l,read(l)])), config=read('assessment');
const base='/tb-k344-c2i-clan-infoteca/';
test('crypt banks have 16 questions by four topics, all with four unique options',()=>{
  for(const lang of langs){
    const bank=banks[lang];validateBank(bank);validateConfig(config,bank);assertCompatibleBanks(banks.en,bank);
    assert.equal(bank.language,lang);assert.equal(bank.questions.length,16);
    for(const topic of cryptTopics)assert.equal(bank.questions.filter(q=>q.topic===topic).length,4);
    for(const q of bank.questions){assert.equal(q.options.length,4);assert.equal(q.source.document,'crypts');assert.equal(q.source.section,q.topic);}
  }
});
test('self-assessment samples two questions per topic, no time limit, no certification mode in profile',()=>{
  const s=startSession(banks.en,config,'simulation',{now:1000,random:()=>0.5});
  assert.equal(s.questions.length,8);assert.equal(s.deadlineAt,null);assert.equal(s.allowReferenceMaterial,true);
  for(const topic of cryptTopics)assert.equal(s.questions.filter(q=>q.topic===topic).length,2);
  assert.deepEqual(cryptProfile.modes,['study','simulation']);assert.equal(cryptProfile.showPass,false);
});
test('study supports every topic with immediate feedback and no pass/fail',()=>{
  for(const topic of cryptTopics){
    const s=startSession(banks.en,studyConfig(config,banks.en,topic,4),'study',{now:1000,random:()=>0.4});
    assert.ok(s.questions.every(q=>q.topic===topic));assert.equal(s.questions.length,4);
    const q=s.questions[0];
    const a=answerQuestion(s,q.questionId,q.correctOptionId,1001);
    assert.equal(getSessionView(a,banks.es,1001).questions[0].feedback.correct,true);
    assert.equal(getResult(finishSession(a,1002),banks.en).passed,null);
  }
});
test('simulation keeps feedback hidden until submission, translated result remains consistent',()=>{
  let s=startSession(banks.en,config,'simulation',{now:1000,random:()=>0.6});
  const q=s.questions[0];s=answerQuestion(s,q.questionId,q.correctOptionId,1001);
  for(const l of langs){
    const v=getSessionView(s,banks[l],1001);
    assert.equal(v.questions[0].selectedOptionId,q.correctOptionId);assert.equal(v.questions[0].feedback,null);
  }
  s=finishSession(s,1002);
  for(const l of langs){
    assert.equal(getSessionView(s,banks[l],1002).questions[0].feedback.correct,true);
    const r=getResult(s,banks[l]);assert.equal(r.correct,1);assert.equal(r.unanswered,7);
  }
});
test('every crypt guide link and reference anchor exists in all languages',()=>{
  for(const lang of langs){
    const prefix=lang==='en'?'':lang+'/';
    const guide=readFileSync(new URL('../src/content/docs/'+prefix+'guides/crypts.md',import.meta.url),'utf8');
    assert.ok(guide.includes('href="../../learning/crypts-assessment/"'));
    assert.ok(existsSync(new URL('../src/content/docs/'+prefix+'learning/crypts-assessment.mdx',import.meta.url)));
    const localePrefix=lang==='en'?'':lang+'/';
    assert.equal(cryptReferenceUrl(base,lang,'crypts'),base+localePrefix+'guides/crypts/');
    for(const topic of cryptTopics){
      assert.ok(guide.includes('id="crypt-'+topic+'"'));
      assert.equal(cryptReferenceUrl(base,lang,'crypts',topic),base+localePrefix+'guides/crypts/#crypt-'+topic);
      assert.ok(cryptProfile.labels[lang][topic]);
    }
    assert.equal(referenceUrl(base,lang,'roe'),base+localePrefix+'kingdom/roe/');
  }
  assert.throws(()=>cryptReferenceUrl(base,'en','roe'));
  assert.throws(()=>cryptReferenceUrl(base,'es','crypts','not-a-topic'));
});
