/** Platform-independent evaluation contracts. Schema 1 supports single-choice questions. */
export type EvaluationMode = 'study' | 'simulation' | 'certification';

export interface SourceReference {
  readonly document: string;
  readonly section: string;
}
export interface QuestionOption {
  readonly id: string;
  readonly text: string;
}
export interface SingleChoiceQuestion {
  readonly id: string;
  readonly topic: string;
  readonly type: 'single-choice';
  readonly source: SourceReference;
  readonly prompt: string;
  readonly options: readonly QuestionOption[];
  readonly correctOptionId: string;
  readonly explanation: string;
}
export type Question = SingleChoiceQuestion;
export interface QuestionBank {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly revision: string;
  readonly language: string;
  readonly title: string;
  readonly questions: readonly Question[];
}
export interface AssessmentConfig {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly bankId: string;
  readonly bankRevision: string;
  readonly questionCount: number;
  /** When provided, quotas must account for every question. Omit for unrestricted sampling. */
  readonly topicQuotas?: Readonly<Record<string, number>>;
  readonly minimumCorrect: number;
  readonly timeLimitSeconds: number | null;
  readonly allowReferenceMaterial: boolean;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
}
export interface SessionQuestion {
  readonly questionId: string;
  readonly topic: string;
  readonly source: SourceReference;
  readonly optionIds: readonly string[];
  /** Internal state, not included in the public view before feedback is permitted. */
  readonly correctOptionId: string;
  readonly selectedOptionId: string | null;
}
export interface EvaluationSession {
  readonly schemaVersion: 1;
  readonly assessmentId: string;
  readonly bankId: string;
  readonly bankRevision: string;
  readonly mode: EvaluationMode;
  readonly participantName: string | null;
  readonly minimumCorrect: number;
  readonly allowReferenceMaterial: boolean;
  /** Study mode has no time limit. Millisecond Unix timestamps supplied by the caller. */
  readonly startedAt: number;
  readonly deadlineAt: number | null;
  readonly lastActionAt: number;
  readonly submittedAt: number | null;
  readonly completionReason: 'submitted' | 'time-limit' | null;
  readonly questions: readonly SessionQuestion[];
}
export interface StartOptions {
  readonly participantName?: string;
  readonly random?: () => number;
  readonly now?: number;
}
export interface QuestionFeedback {
  readonly correctOptionId: string;
  readonly correct: boolean;
  readonly explanation: string;
  readonly source: SourceReference;
}
export interface QuestionView {
  readonly id: string;
  readonly topic: string;
  readonly prompt: string;
  readonly options: readonly QuestionOption[];
  readonly selectedOptionId: string | null;
  readonly feedback: QuestionFeedback | null;
}
export interface SessionView {
  readonly assessmentId: string;
  readonly language: string;
  readonly title: string;
  readonly mode: EvaluationMode;
  readonly participantName: string | null;
  readonly allowReferenceMaterial: boolean;
  readonly status: 'active' | 'expired' | 'completed';
  readonly answeredCount: number;
  readonly totalQuestions: number;
  readonly remainingSeconds: number | null;
  readonly questions: readonly QuestionView[];
}
export interface ScoreSummary {
  readonly total: number;
  readonly correct: number;
  readonly incorrect: number;
  readonly unanswered: number;
  readonly percentage: number;
}
export interface TopicScore extends ScoreSummary {
  readonly topic: string;
}
export interface ResultQuestion {
  readonly questionId: string;
  readonly topic: string;
  readonly selectedOptionId: string | null;
  readonly correctOptionId: string;
  readonly outcome: 'correct' | 'incorrect' | 'unanswered';
  readonly source: SourceReference;
}
export interface EvaluationResult extends ScoreSummary {
  readonly assessmentId: string;
  readonly bankId: string;
  readonly bankRevision: string;
  readonly mode: EvaluationMode;
  readonly participantName: string | null;
  readonly minimumCorrect: number;
  /** Study mode provides a score, not a pass/fail decision. */
  readonly passed: boolean | null;
  readonly startedAt: number;
  readonly submittedAt: number;
  readonly durationMs: number;
  readonly completionReason: 'submitted' | 'time-limit';
  readonly topics: readonly TopicScore[];
  readonly questions: readonly ResultQuestion[];
}
