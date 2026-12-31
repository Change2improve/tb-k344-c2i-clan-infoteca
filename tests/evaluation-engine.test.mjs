import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateBank, validateConfig, assertCompatibleBanks, startSession,
  answerQuestion, finishSession, getSessionView, getResult
} from '../src/lib/evaluation/index.ts';

const read = name => JSON.parse(readFileSync(new URL(
  '../src/data/evaluation/k344-roe-ukp/' + name + '.json', import.meta.url
), 'utf8'));
const bank = read('en');
const config = read('certification');
const t0 = 1_800_000_000_000;
const rng = (seed = 2027) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const start = (mode = 'certification', c = config, seed = 2027) =>
  startSession(bank, c, mode, { participantName: 'Player', random: rng(seed), now: t0 });
const wrong = q => q.optionIds.find(id => id !== q.correctOptionId);
const fill = (s, n) => s.questions.reduce((state, q, i) =>
  answerQuestion(state, q.questionId, i < n ? q.correctOptionId : wrong(q), t0 + i + 1), s);

test('generic bank and config accept the actual four-language data', () => {
  validateBank(bank); validateConfig(config, bank);
  for (const lang of ['es', 'pt', 'fr']) assertCompatibleBanks(bank, read(lang));
});

test('reject invalid schema, duplicate question IDs, duplicate option IDs/text and unknown correct answer', () => {
  for (const change of [
    b => { b.schemaVersion = 2; },
    b => { b.questions[1].id = b.questions[0].id; },
    b => { b.questions[0].options[1].id = b.questions[0].options[0].id; },
    b => { b.questions[0].options[1].text = b.questions[0].options[0].text; },
    b => { b.questions[0].correctOptionId = 'unknown'; },
    b => { b.questions[0].type = 'multiple-choice'; },
    b => { b.questions[0].options = []; },
    b => { b.questions[0].source.section = ''; }
  ]) {
    const b = structuredClone(bank); change(b);
    assert.throws(() => validateBank(b), RangeError);
  }
  assert.throws(() => validateBank(null), RangeError);
});

test('reject mismatched revision, invalid counts, quotas, time and flags', () => {
  for (const changes of [
    { bankRevision: 'old' }, { questionCount: 0 }, { questionCount: 46 },
    { minimumCorrect: 0 }, { minimumCorrect: 6 },
    { topicQuotas: { roe: 4, ukp: 2 } }, { topicQuotas: { roe: 3, missing: 2 } },
    { topicQuotas: { roe: -1, ukp: 6 } }, { timeLimitSeconds: 0 },
    { timeLimitSeconds: 1.5 }, { shuffleOptions: 'yes' }
  ]) assert.throws(() => validateConfig({ ...config, ...changes }, bank), RangeError);
});

test('certification selects exactly 3 RoE and 2 UKP, without repeats', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = start('certification', config, seed);
    assert.equal(new Set(s.questions.map(q => q.questionId)).size, 5);
    assert.equal(s.questions.filter(q => q.topic === 'roe').length, 3);
    assert.equal(s.questions.filter(q => q.topic === 'ukp').length, 2);
    for (const q of s.questions) {
      const expected = bank.questions.find(x => x.id === q.questionId);
      assert.deepEqual([...q.optionIds].sort(), expected.options.map(x => x.id).sort());
    }
  }
});

test('randomized sampling and display order are reproducible with an injected RNG', () => {
  assert.deepEqual(start('certification', config, 1), start('certification', config, 1));
  assert.notDeepEqual(start('certification', config, 1).questions, start('certification', config, 2).questions);
  assert.throws(() => startSession(bank, config, 'simulation', { now: t0, random: () => 1 }), RangeError);
});

test('display shuffle flags are independent of sampling and preserve original order when false', () => {
  const s = start('simulation', { ...config, shuffleQuestions: false, shuffleOptions: false });
  const selectedIds = new Set(s.questions.map(q => q.questionId));
  const selected = bank.questions.filter(q => selectedIds.has(q.id));
  assert.deepEqual(s.questions.map(q => q.questionId), selected.map(q => q.id));
  for (let i = 0; i < selected.length; i++) {
    assert.deepEqual(s.questions[i].optionIds, selected[i].options.map(o => o.id));
  }
});

test('engine also works with unrelated topics and a two-option single-choice question', () => {
  const b = { id: 'physics', schemaVersion: 1, revision: '1', language: 'en', title: 'Physics',
    questions: [{ id: 'q1', topic: 'units', type: 'single-choice',
      source: { document: 'study-guide', section: '1' }, prompt: 'SI unit of energy?',
      options: [{ id: 'a', text: 'joule' }, { id: 'b', text: 'watt' }],
      correctOptionId: 'a', explanation: 'A joule measures energy.' }] };
  const c = { id: 'practice', schemaVersion: 1, bankId: 'physics', bankRevision: '1',
    questionCount: 1, minimumCorrect: 1, timeLimitSeconds: null,
    allowReferenceMaterial: false, shuffleQuestions: false, shuffleOptions: false };
  let s = startSession(b, c, 'study', { now: t0 });
  assert.equal(getSessionView(s, b, t0).questions[0].feedback, null);
  s = answerQuestion(s, 'q1', 'a', t0 + 1);
  assert.equal(getSessionView(s, b, t0 + 1).questions[0].feedback.correct, true);
  assert.equal(getResult(finishSession(s, t0 + 2), b).passed, null);
});

test('certification requires a participant, study and simulation do not', () => {
  assert.throws(() => startSession(bank, config, 'certification', { now: t0 }), /Participant/);
  assert.throws(() => startSession(bank, config, 'certification', { participantName: '   ', now: t0 }), /Participant/);
  assert.throws(() => startSession(bank, config, 'certification', { participantName: 'a\nb', now: t0 }), /Invalid participant/);
  assert.equal(startSession(bank, config, 'study', { now: t0 }).participantName, null);
  assert.equal(startSession(bank, config, 'simulation', { now: t0 }).participantName, null);
  assert.equal(startSession(bank, config, 'certification', { participantName: ' Player ', now: t0 }).participantName, 'Player');
});

test('study feedback is immediate, answered questions are locked and no candidate pass/fail is issued', () => {
  let s = start('study', { ...config, timeLimitSeconds: 1, allowReferenceMaterial: false });
  const first = s.questions[0];
  assert.equal(s.deadlineAt, null);
  assert.equal(getSessionView(s, bank, t0).allowReferenceMaterial, true);
  s = answerQuestion(s, first.questionId, wrong(first), t0 + 5000);
  const view = getSessionView(s, bank, t0 + 5000);
  assert.equal(view.questions[0].feedback.correct, false);
  assert.equal(view.questions[0].feedback.correctOptionId, first.correctOptionId);
  assert.ok(view.questions[0].feedback.explanation);
  assert.equal(view.questions[1].feedback, null);
  assert.throws(() => answerQuestion(s, first.questionId, first.correctOptionId, t0 + 5001), /locked/);
  assert.equal(getResult(finishSession(s, t0 + 5002), bank).passed, null);
});

test('simulation and certification withhold feedback and answer key until submitted', () => {
  for (const mode of ['simulation', 'certification']) {
    let s = start(mode);
    const q = s.questions[0];
    s = answerQuestion(s, q.questionId, q.correctOptionId, t0 + 1);
    const view = getSessionView(s, bank, t0 + 1);
    assert.equal(view.questions[0].feedback, null);
    assert.ok(!JSON.stringify(view).includes('correctOptionId'));
    assert.ok(!JSON.stringify(view).includes('"explanation"'));
    assert.throws(() => getResult(s, bank), /Submit/);
    const complete = finishSession(s, t0 + 2);
    assert.ok(getSessionView(complete, bank, t0 + 2).questions[0].feedback.correct);
  }
});

test('examination answers can be revised or cleared before submission; no input mutation', () => {
  const s = start();
  const q = s.questions[0];
  const snapshot = structuredClone(s);
  const a = answerQuestion(s, q.questionId, wrong(q), t0 + 1);
  const b = answerQuestion(a, q.questionId, q.correctOptionId, t0 + 2);
  const c = answerQuestion(b, q.questionId, null, t0 + 3);
  assert.deepEqual(s, snapshot);
  assert.equal(a.questions[0].selectedOptionId, wrong(q));
  assert.equal(b.questions[0].selectedOptionId, q.correctOptionId);
  assert.equal(getSessionView(c, bank, t0 + 3).answeredCount, 0);
  assert.throws(() => answerQuestion(c, q.questionId, 'unknown', t0 + 4), /Option/);
  assert.throws(() => answerQuestion(c, 'unknown', q.correctOptionId, t0 + 4), /Question/);
  assert.throws(() => answerQuestion(c, q.questionId, q.correctOptionId, t0), /time/);
});

test('changing language retains order, stable IDs, selected answers and result', () => {
  let s = start();
  s = answerQuestion(s, s.questions[0].questionId, s.questions[0].correctOptionId, t0 + 1);
  const original = getSessionView(s, bank, t0 + 1);
  for (const lang of ['es', 'pt', 'fr']) {
    const other = getSessionView(s, read(lang), t0 + 1);
    assert.equal(other.language, lang);
    assert.deepEqual(other.questions.map(q => [q.id, q.options.map(o => o.id), q.selectedOptionId]),
      original.questions.map(q => [q.id, q.options.map(o => o.id), q.selectedOptionId]));
    assert.notEqual(other.questions[0].prompt, original.questions[0].prompt);
  }
  s = finishSession(s, t0 + 2);
  for (const lang of ['es', 'pt', 'fr']) assert.deepEqual(getResult(s, read(lang)), getResult(s, bank));
});

test('incompatible translated keys, references and revision are rejected', () => {
  const s = start();
  for (const change of [
    b => { b.revision = 'different'; },
    b => { const q = b.questions.find(q => q.id === s.questions[0].questionId);
      q.correctOptionId = q.options.find(o => o.id !== q.correctOptionId).id; },
    b => { b.questions.find(q => q.id === s.questions[0].questionId).source.section = 'wrong'; }
  ]) {
    const b = read('es'); change(b);
    assert.throws(() => assertCompatibleBanks(bank, b), RangeError);
    assert.throws(() => getSessionView(s, b, t0), RangeError);
  }
});

test('certification threshold is four correct out of five, unaffected by option order', () => {
  for (const n of [0, 3, 4, 5]) {
    const s = finishSession(fill(start(), n), t0 + 10);
    const r = getResult(s, bank);
    assert.equal(r.correct, n);
    assert.equal(r.percentage, n * 20);
    assert.equal(r.passed, n >= 4);
    assert.equal(r.topics.reduce((sum, t) => sum + t.correct, 0), n);
    assert.equal(r.topics.find(t => t.topic === 'roe').total, 3);
    assert.equal(r.topics.find(t => t.topic === 'ukp').total, 2);
    assert.equal(r.questions.length, 5);
  }
});

test('unanswered questions count against the full denominator, finished session cannot change', () => {
  let s = start();
  const q = s.questions[0];
  s = answerQuestion(s, q.questionId, q.correctOptionId, t0 + 1);
  s = finishSession(s, t0 + 2);
  const r = getResult(s, bank);
  assert.equal(r.unanswered, 4);
  assert.equal(r.incorrect, 0);
  assert.equal(r.percentage, 20);
  assert.equal(r.durationMs, 2);
  assert.equal(r.passed, false);
  assert.throws(() => answerQuestion(s, q.questionId, wrong(q), t0 + 3), /active/);
  assert.equal(finishSession(s, t0 + 3), s);
});

test('optional time limit blocks answers at deadline and finishes at effective expiration', () => {
  const s = start('simulation', { ...config, timeLimitSeconds: 5 });
  const q = s.questions[0];
  assert.equal(getSessionView(s, bank, t0 + 4001).remainingSeconds, 1);
  const a = answerQuestion(s, q.questionId, q.correctOptionId, t0 + 4999);
  assert.equal(getSessionView(a, bank, t0 + 5000).status, 'expired');
  assert.equal(getSessionView(a, bank, t0 + 5000).questions[0].feedback, null);
  assert.throws(() => answerQuestion(a, q.questionId, wrong(q), t0 + 5000), /active/);
  const f = finishSession(a, t0 + 10000);
  const r = getResult(f, bank);
  assert.equal(r.durationMs, 5000);
  assert.equal(r.completionReason, 'time-limit');
  assert.equal(r.correct, 1);
  assert.equal(getSessionView(f, bank, t0 + 10000).remainingSeconds, 0);
});
