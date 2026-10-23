import { type SubmissionEvent, type SubmissionOutcome, normalizeAnswer } from '@buzzer/shared';

export const SAMPLE_PARTICIPANT_ID = '9a1b2c3d4e5f60718293a4b5c6d7e8f9';

export interface SubmissionEventOptions {
  seq: number;
  groupId?: string;
  questionNumber?: number;
  /** 送出時的原文；正規化後的值依 `normalizeAnswer` 產生。 */
  answers?: string[];
  outcome?: SubmissionOutcome;
  /** 預設依序號產生，序號越大越晚。 */
  receivedAt?: string;
  /** 預設依序號產生，不重複。 */
  submissionId?: string;
  participantId?: string;
}

/** 產生一筆符合 schema 的提交事件（003 tasks T021），單元測試共用。預設是第 1 組第 3 題被接受的提交。 */
export function submissionEvent(options: SubmissionEventOptions): SubmissionEvent {
  const { seq } = options;
  return {
    kind: 'submission',
    seq,
    receivedAt: options.receivedAt ?? new Date(Date.UTC(2026, 10, 3, 6, 10, 0, seq * 10)).toISOString(),
    submissionId: options.submissionId ?? seq.toString(16).padStart(32, '0'),
    groupId: options.groupId ?? 'g1',
    participantId: options.participantId ?? SAMPLE_PARTICIPANT_ID,
    questionNumber: options.questionNumber ?? 3,
    answers: (options.answers ?? ['0']).map((raw) => ({ raw, normalized: normalizeAnswer(raw) })),
    outcome: options.outcome ?? { kind: 'accepted' },
  };
}
