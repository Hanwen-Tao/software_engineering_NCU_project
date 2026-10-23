import type { StudentSnapshot } from '@buzzer/shared';
import { useState } from 'react';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerCard } from './AnswerCard';
import { useSubmitAnswer } from './useSubmitAnswer';

/**
 * 搶答中的作答區（003 US1、tasks T040）：依回合題目順序每題一張作答卡片。
 * 還沒送出的輸入以題號為鍵存在這個元件，只留在這個頁面、不送給伺服器（FR-004），快照更新時不會被清掉
 * （例如老師切換題目敘述）；本組已送出的題目改成顯示快照中的答案。
 */
export function AnswerSheet({ snapshot, socket, connected }: { snapshot: StudentSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [drafts, setDrafts] = useState<ReadonlyMap<number, string[]>>(() => new Map());
  const { statusOf, submit } = useSubmitAnswer(socket);

  return (
    <ol className="space-y-4" aria-label="本回合的題目">
      {snapshot.round.questions.map((question) => {
        const draft = drafts.get(question.number) ?? question.subQuestionLabels.map(() => '');
        return (
          <AnswerCard
            key={question.number}
            question={question}
            text={snapshot.questionTexts?.find((text) => text.number === question.number) ?? null}
            submitted={snapshot.myAnswers.find((answer) => answer.questionNumber === question.number) ?? null}
            draft={draft}
            onDraftChange={(next) => setDrafts((current) => new Map(current).set(question.number, next))}
            status={statusOf(question.number)}
            connected={connected}
            onSubmit={() => void submit(question.number, draft)}
          />
        );
      })}
    </ol>
  );
}
