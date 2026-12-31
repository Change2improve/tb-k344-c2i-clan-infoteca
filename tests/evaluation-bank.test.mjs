import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(new URL(
  '../src/data/evaluation/k344-roe-ukp/' + file + '.json', import.meta.url
), 'utf8'));
const en = read('en');
const locales = ['en', 'es', 'pt', 'fr'];

test('evaluation banks have 45 unique questions, 30 RoE and 15 UKP, with four distinct options and exactly one correct option', () => {
  for (const language of locales) {
    const bank = read(language);
    assert.equal(bank.language, language);
    assert.equal(bank.questions.length, 45);
    assert.equal(new Set(bank.questions.map(q => q.id)).size, 45);
    assert.equal(bank.questions.filter(q => q.topic === 'roe').length, 30);
    assert.equal(bank.questions.filter(q => q.topic === 'ukp').length, 15);
    for (const q of bank.questions) {
      assert.equal(q.type, 'single-choice');
      assert.ok(q.prompt.trim() && q.explanation.trim() && q.source.section.trim());
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options.map(o => o.id)).size, 4);
      assert.equal(new Set(q.options.map(o => o.text.trim())).size, 4);
      assert.ok(q.options.every(o => o.text.trim()));
      assert.equal(q.options.filter(o => o.id === q.correctOptionId).length, 1);
    }
  }
});

test('translated banks retain stable question identifiers, option identifiers, correct answers and rule references', () => {
  const shape = bank => ({
    id: bank.id, revision: bank.revision, schemaVersion: bank.schemaVersion,
    questions: bank.questions.map(q => ({
      id: q.id, topic: q.topic, type: q.type, source: q.source,
      options: q.options.map(o => o.id), correctOptionId: q.correctOptionId
    }))
  });
  for (const language of locales) assert.deepEqual(shape(read(language)), shape(en));
});

test('certification uses approved topic quotas and passing conditions', () => {
  const config = read('certification');
  assert.equal(config.bankId, en.id);
  assert.equal(config.bankRevision, en.revision);
  assert.equal(config.questionCount, 5);
  assert.deepEqual(config.topicQuotas, { roe: 3, ukp: 2 });
  assert.equal(Object.values(config.topicQuotas).reduce((a,b) => a+b, 0), config.questionCount);
  assert.equal(config.minimumCorrect, 4);
  assert.equal(config.timeLimitSeconds, null);
  assert.equal(config.allowReferenceMaterial, true);
  assert.equal(config.shuffleQuestions, true);
  assert.equal(config.shuffleOptions, true);
});

test('revised question 17 identifies ten senators in every language', () => {
  for (const language of locales) {
    const q = read(language).questions.find(q => q.id === 'roe-017');
    assert.equal(q.options.find(o => o.id === q.correctOptionId).text, '10');
  }
});
