import type { StudentActivityResponse } from '@buzzer/shared';
import { secondaryButton } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

/** 選擇組別（FR-012）：大按鈕列出組別；任何人都可以選任何組（D5）。 */
export function GroupPicker({ activity, onPick, onBack }: { activity: StudentActivityResponse; onPick: (groupId: string) => void; onBack: () => void }) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{activity.name}</h1>
        <p className="mt-2 text-lg">{STUDENT_MESSAGES.pickGroup}</p>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {activity.groups.map((group) => (
          <li key={group.id}>
            <button
              type="button"
              onClick={() => onPick(group.id)}
              className="w-full rounded-lg border-2 border-blue-900 bg-blue-800 px-6 py-6 text-2xl font-bold text-white hover:bg-blue-900"
            >
              {group.name}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={secondaryButton} onClick={onBack}>
        重新輸入代碼
      </button>
    </section>
  );
}
