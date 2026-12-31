import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { studyConfig, referenceUrl, certificationReport, languages } from '../src/lib/evaluation-ui/helpers.ts';
import { translations } from '../src/lib/evaluation-ui/i18n.ts';
import { startSession, answerQuestion, finishSession, getResult, getSessionView } from '../src/lib/evaluation/index.ts';
const read = f => JSON.parse(readFileSync(new URL('../src/data/evaluation/k344-roe-ukp/'+f+'.json',import.meta.url)));
const config=read('certification'), bank=read('en');
test('study configurations use the selected topic and all available questions',()=>{
  for (const [topic,count] of [['all',45],['roe',30],['ukp',15]]) {
    const s=startSession(bank,studyConfig(config,bank,topic,count),'study',{now:0});
    assert.equal(s.questions.length,count);
    assert.ok(s.questions.every(q=>topic==='all'||q.topic===topic));
  }
  assert.throws(()=>studyConfig(config,bank,'ukp',16));
  assert.equal(config.questionCount,5);
});
test('all four dictionaries have identical keys and nonempty translations',()=>{
  for (const lang of languages) {
    assert.deepEqual(Object.keys(translations[lang]).sort(),Object.keys(translations.en).sort());
    assert.ok(Object.values(translations[lang]).every(x=>typeof x==='string'&&x.trim()));
  }
});
test('localized links preserve GitHub Pages base and root English route',()=>{
  for (const lang of languages) for (const doc of ['roe','ukp']) {
    assert.equal(referenceUrl('/tb-k344-c2i-clan-infoteca/',lang,doc),
      '/tb-k344-c2i-clan-infoteca'+(lang==='en'?'':'/'+lang)+'/kingdom/'+doc+'/');
  }
  assert.throws(()=>referenceUrl('/','en','invalid'));
});
test('language changes preserve selected option IDs and question order',()=>{
  let session=startSession(bank,config,'certification',{participantName:'Player',now:0});
  const q=session.questions[0];
  session=answerQuestion(session,q.questionId,q.optionIds[1],1);
  for (const lang of languages) {
    const view=getSessionView(session,read(lang),1);
    assert.equal(view.questions[0].selectedOptionId,q.optionIds[1]);
    assert.deepEqual(view.questions.map(q=>q.id),session.questions.map(q=>q.questionId));
    assert.equal(view.questions[0].feedback,null);
  }
});
test('English certification report is short, clearly unverified and contains no question answers',()=>{
  let session=startSession(bank,config,'certification',{participantName:'X'.repeat(120),now:0});
  for (const q of session.questions) session=answerQuestion(session,q.questionId,q.correctOptionId,1000);
  const result=getResult(finishSession(session,2000),bank);
  const report=certificationReport(result);
  assert.ok(report.length<=900);
  assert.match(report,/Score: 5\/5/);
  assert.match(report,/ROE: 3\/3/);
  assert.match(report,/UKP: 2\/2/);
  assert.match(report,/Self-reported.*Superior verification/);
  assert.ok(!report.includes(session.questions[0].questionId));
  assert.throws(()=>certificationReport({...result,mode:'study'}));
});
