/** Pure evaluation logic. No UI, storage, network, or framework dependencies.
 * Client-side evaluation is not tamper-proof certification. The host owns authentication,
 * persistence, reporting, and deadline enforcement when a user is idle.
 */
import type {
  AssessmentConfig, EvaluationMode, EvaluationResult, EvaluationSession, Question,
  QuestionBank, QuestionView, ResultQuestion, ScoreSummary, SessionQuestion, SessionView,
  StartOptions, TopicScore
} from './types.ts';

function fail(message: string): never { throw new RangeError(message); }

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function integer(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
}
function boolean(value: unknown): value is boolean { return typeof value === 'boolean'; }

export function validateBank(value: unknown): asserts value is QuestionBank {
  if (!record(value) || value.schemaVersion !== 1 || !nonempty(value.id) ||
      !nonempty(value.revision) || !nonempty(value.language) || !nonempty(value.title) ||
      !Array.isArray(value.questions) || !value.questions.length) fail('Invalid question bank.');
  const questionIds = new Set<string>();
  for (const q of value.questions) {
    if (!record(q) || !nonempty(q.id) || !nonempty(q.topic) || q.type !== 'single-choice' ||
        !nonempty(q.prompt) || !nonempty(q.explanation) || !record(q.source) ||
        !nonempty(q.source.document) || !nonempty(q.source.section) ||
        !Array.isArray(q.options) || q.options.length < 2 || !nonempty(q.correctOptionId)) {
      fail('Invalid single-choice question.');
    }
    if (questionIds.has(q.id)) fail('Duplicate question ID: ' + q.id);
    questionIds.add(q.id);
    const optionIds = new Set<string>();
    const optionTexts = new Set<string>();
    for (const o of q.options) {
      if (!record(o) || !nonempty(o.id) || !nonempty(o.text) ||
          optionIds.has(o.id) || optionTexts.has(o.text.trim())) fail('Invalid or duplicate option: ' + q.id);
      optionIds.add(o.id); optionTexts.add(o.text.trim());
    }
    if (!optionIds.has(q.correctOptionId)) fail('Correct option not found: ' + q.id);
  }
}

export function validateConfig(value: unknown, bank: QuestionBank): asserts value is AssessmentConfig {
  validateBank(bank);
  if (!record(value) || value.schemaVersion !== 1 || !nonempty(value.id) ||
      value.bankId !== bank.id || value.bankRevision !== bank.revision ||
      !integer(value.questionCount, 1) || value.questionCount > bank.questions.length ||
      !integer(value.minimumCorrect, 1) || value.minimumCorrect > value.questionCount ||
      !(value.timeLimitSeconds === null || integer(value.timeLimitSeconds, 1)) ||
      !boolean(value.allowReferenceMaterial) || !boolean(value.shuffleQuestions) ||
      !boolean(value.shuffleOptions)) fail('Invalid assessment configuration or incompatible bank.');
  if (value.topicQuotas !== undefined) {
    if (!record(value.topicQuotas)) fail('Invalid topic quotas.');
    let sum = 0;
    for (const [topic, count] of Object.entries(value.topicQuotas)) {
      if (!nonempty(topic) || !integer(count, 1) ||
          count > bank.questions.filter(q => q.topic === topic).length) fail('Insufficient questions for topic: ' + topic);
      sum += count;
    }
    if (sum !== value.questionCount) fail('Topic quotas must equal question count.');
  }
}

/** Check every question, not only those selected, before using a translated bank. */
export function assertCompatibleBanks(reference: QuestionBank, candidate: QuestionBank): void {
  validateBank(reference); validateBank(candidate);
  if (reference.id !== candidate.id || reference.revision !== candidate.revision ||
      reference.questions.length !== candidate.questions.length) fail('Incompatible bank revision or question count.');
  const candidateById = new Map(candidate.questions.map(q => [q.id, q]));
  for (const q of reference.questions) {
    const other = candidateById.get(q.id);
    if (!other || q.topic !== other.topic || q.type !== other.type ||
        q.source.document !== other.source.document || q.source.section !== other.source.section ||
        q.correctOptionId !== other.correctOptionId || q.options.length !== other.options.length ||
        q.options.some(o => !other.options.some(x => x.id === o.id))) fail('Incompatible translation: ' + q.id);
  }
}

function timestamp(now: number): number {
  if (!integer(now, 0) || now > 8_640_000_000_000_000) fail('Invalid timestamp.');
  return now;
}
function actionTime(session: EvaluationSession, now: number): number {
  timestamp(now);
  if (now < session.lastActionAt) fail('Action time cannot precede the previous action.');
  return now;
}
function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const n = random();
    if (!Number.isFinite(n) || n < 0 || n >= 1) fail('Random source must return a number in [0, 1).');
    const j = Math.floor(n * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function startSession(bank: QuestionBank, config: AssessmentConfig,
  mode: EvaluationMode, options: StartOptions = {}): EvaluationSession {
  validateConfig(config, bank);
  if (!['study', 'simulation', 'certification'].includes(mode)) fail('Unknown evaluation mode.');
  if (options.participantName !== undefined && typeof options.participantName !== 'string') fail('Invalid participant name.');
  const participantName = options.participantName?.trim() || null;
  if (participantName && (participantName.length > 120 || /[\u0000-\u001f\u007f]/u.test(participantName))) fail('Invalid participant name.');
  if (mode === 'certification' && !participantName) fail('Participant name required for certification.');
  const random = options.random ?? Math.random;
  if (typeof random !== 'function') fail('Invalid random source.');
  const startedAt = timestamp(options.now ?? Date.now());
  const deadlineAt = mode === 'study' || config.timeLimitSeconds === null ? null :
    timestamp(startedAt + config.timeLimitSeconds * 1000);

  // Selection is random even if display shuffling is disabled.
  // Quotas select from separate disjoint topics, so no duplicate questions.
  let selected: Question[] = [];
  if (config.topicQuotas) {
    for (const [topic, quota] of Object.entries(config.topicQuotas)) {
      selected.push(...shuffle(bank.questions.filter(q => q.topic === topic), random).slice(0, quota));
    }
  } else {
    selected = shuffle(bank.questions, random).slice(0, config.questionCount);
  }
  if (config.shuffleQuestions) selected = shuffle(selected, random);
  else {
    const chosen = new Set(selected.map(q => q.id));
    selected = bank.questions.filter(q => chosen.has(q.id));
  }
  const questions = selected.map(q => ({
    questionId: q.id, topic: q.topic, source: { ...q.source },
    optionIds: config.shuffleOptions ? shuffle(q.options.map(o => o.id), random) : q.options.map(o => o.id),
    correctOptionId: q.correctOptionId, selectedOptionId: null
  }));
  return {
    schemaVersion: 1, assessmentId: config.id, bankId: bank.id, bankRevision: bank.revision,
    mode, participantName, minimumCorrect: config.minimumCorrect,
    allowReferenceMaterial: mode === 'study' || config.allowReferenceMaterial,
    startedAt, deadlineAt, lastActionAt: startedAt, submittedAt: null, completionReason: null, questions
  };
}

function status(session: EvaluationSession, now: number): SessionView['status'] {
  if (session.submittedAt !== null) return 'completed';
  return session.deadlineAt !== null && now >= session.deadlineAt ? 'expired' : 'active';
}
function requireActive(session: EvaluationSession, now: number): void {
  actionTime(session, now);
  if (status(session, now) !== 'active') fail('Session is no longer active.');
}

/** Record an answer by stable option ID; study answers lock on submission for feedback. */
export function answerQuestion(session: EvaluationSession, questionId: string,
  optionId: string | null, now: number = Date.now()): EvaluationSession {
  requireActive(session, now);
  const target = session.questions.find(q => q.questionId === questionId);
  if (!target) fail('Question is not part of this session.');
  if (optionId !== null && !target.optionIds.includes(optionId)) fail('Option is not part of this question.');
  if (session.mode === 'study' && (target.selectedOptionId !== null || optionId === null)) {
    fail('Study answers are locked after answering; select an option to answer.');
  }
  return {
    ...session, lastActionAt: now,
    questions: session.questions.map(q => q.questionId === questionId ?
      { ...q, selectedOptionId: optionId } : q)
  };
}

/** Unanswered questions are scored as zero. Hosts should confirm early submission. */
export function finishSession(session: EvaluationSession, now: number = Date.now()): EvaluationSession {
  actionTime(session, now);
  if (session.submittedAt !== null) return session;
  const expired = session.deadlineAt !== null && now >= session.deadlineAt;
  // Do not inflate duration if a timed session is finalized late by the host.
  const submittedAt = expired ? session.deadlineAt! : now;
  return { ...session, submittedAt, lastActionAt: now, completionReason: expired ? 'time-limit' : 'submitted' };
}

function matchQuestion(item: SessionQuestion, bankById: ReadonlyMap<string, Question>): Question {
  const q = bankById.get(item.questionId);
  if (!q || q.topic !== item.topic || q.correctOptionId !== item.correctOptionId ||
      q.source.document !== item.source.document || q.source.section !== item.source.section ||
      q.options.length !== item.optionIds.length || item.optionIds.some(id => !q.options.some(o => o.id === id))) {
    fail('Bank question is incompatible with session: ' + item.questionId);
  }
  return q;
}

/** Present the same selected IDs and display order in another language.
 * Correct answers, explanations and per-question feedback are intentionally omitted
 * until answered in study mode or until the examination has been submitted.
 */
export function getSessionView(session: EvaluationSession, bank: QuestionBank,
  now: number = Date.now()): SessionView {
  actionTime(session, now);
  validateBank(bank);
  if (bank.id !== session.bankId || bank.revision !== session.bankRevision) fail('Bank revision does not match session.');
  const byId = new Map(bank.questions.map(q => [q.id, q]));
  const state = status(session, now);
  const questions: QuestionView[] = session.questions.map(item => {
    const q = matchQuestion(item, byId);
    const show = state === 'completed' || (session.mode === 'study' && item.selectedOptionId !== null);
    return {
      id: q.id, topic: q.topic, prompt: q.prompt,
      options: item.optionIds.map(id => {
        const option = q.options.find(o => o.id === id)!;
        return { id: option.id, text: option.text };
      }),
      selectedOptionId: item.selectedOptionId,
      feedback: show ? {
        correctOptionId: q.correctOptionId, correct: item.selectedOptionId === q.correctOptionId,
        explanation: q.explanation, source: { ...q.source }
      } : null
    };
  });
  return {
    assessmentId: session.assessmentId, language: bank.language, title: bank.title,
    mode: session.mode, participantName: session.participantName,
    allowReferenceMaterial: session.allowReferenceMaterial,
    status: state, answeredCount: session.questions.filter(q => q.selectedOptionId !== null).length,
    totalQuestions: session.questions.length,
    remainingSeconds: session.deadlineAt === null ? null :
      Math.max(0, Math.ceil((session.deadlineAt - (session.submittedAt ?? now)) / 1000)),
    questions
  };
}

function score(questions: readonly ResultQuestion[]): ScoreSummary {
  const total = questions.length;
  const correct = questions.filter(q => q.outcome === 'correct').length;
  const incorrect = questions.filter(q => q.outcome === 'incorrect').length;
  const unanswered = total - correct - incorrect;
  return { total, correct, incorrect, unanswered, percentage: total ? 100 * correct / total : 0 };
}

/** Machine-readable, language-independent summary for a later report renderer. */
export function getResult(session: EvaluationSession, bank: QuestionBank): EvaluationResult {
  if (session.submittedAt === null || session.completionReason === null) fail('Submit session before requesting results.');
  validateBank(bank);
  if (bank.id !== session.bankId || bank.revision !== session.bankRevision) fail('Bank revision does not match session.');
  const byId = new Map(bank.questions.map(q => [q.id, q]));
  const questions: ResultQuestion[] = session.questions.map(item => {
    const q = matchQuestion(item, byId);
    return {
      questionId: item.questionId, topic: item.topic,
      selectedOptionId: item.selectedOptionId, correctOptionId: item.correctOptionId,
      source: { ...q.source }, outcome: item.selectedOptionId === null ? 'unanswered' :
        item.selectedOptionId === item.correctOptionId ? 'correct' : 'incorrect'
    };
  });
  const total = score(questions);
  const topics: TopicScore[] = [...new Set(questions.map(q => q.topic))].sort().map(topic =>
    ({ topic, ...score(questions.filter(q => q.topic === topic)) }));
  return {
    ...total, assessmentId: session.assessmentId, bankId: session.bankId, bankRevision: session.bankRevision,
    mode: session.mode, participantName: session.participantName, minimumCorrect: session.minimumCorrect,
    passed: session.mode === 'study' ? null : total.correct >= session.minimumCorrect,
    startedAt: session.startedAt, submittedAt: session.submittedAt,
    durationMs: session.submittedAt - session.startedAt,
    completionReason: session.completionReason, topics, questions
  };
}
