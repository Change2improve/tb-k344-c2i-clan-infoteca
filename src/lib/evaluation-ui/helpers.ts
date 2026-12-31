import type { AssessmentConfig, EvaluationResult, QuestionBank } from '../evaluation/types.ts';

export const languages = ['en', 'es', 'pt', 'fr'] as const;
export type Language = typeof languages[number];

export function studyConfig(base: AssessmentConfig, bank: QuestionBank, topic: string, count: number): AssessmentConfig {
  const available = bank.questions.filter(q => topic === 'all' || q.topic === topic).length;
  if (!Number.isInteger(count) || count < 1 || count > available) throw new Error('Invalid study question count.');
  const { topicQuotas: _quotas, ...rest } = base;
  return { ...rest, questionCount: count, minimumCorrect: Math.ceil(count * 0.8),
    timeLimitSeconds: null, allowReferenceMaterial: true,
    ...(topic === 'all' ? {} : { topicQuotas: { [topic]: count } }) };
}

export function referenceUrl(base: string, lang: Language, document: string): string {
  if (document !== 'roe' && document !== 'ukp') throw new Error('Unknown reference.');
  if (!languages.includes(lang)) throw new Error('Unknown language.');
  return base.replace(/\/$/, '') + (lang === 'en' ? '' : '/' + lang) + '/kingdom/' + document + '/';
}

export function certificationReport(result: EvaluationResult): string {
  if (result.mode !== 'certification') throw new Error('Certification result required.');
  return [
    '===== C2i RoE & UKP CERTIFICATION =====',
    'Player: ' + result.participantName,
    'Date (UTC): ' + new Date(result.submittedAt).toISOString().slice(0, 10),
    'Score: ' + result.correct + '/' + result.total + ' (' + Math.round(result.percentage) + '%)',
    ...result.topics.map(t => t.topic.toUpperCase() + ': ' + t.correct + '/' + t.total),
    'Result: ' + (result.passed ? 'PASS' : 'FAIL'),
    'Bank revision: ' + result.bankRevision,
    'Self-reported result. Requires Superior verification.'
  ].join('\n');
}
