import { Link } from 'react-router';

const ROLES = [
  { to: '/teacher', label: '老師', description: '匯入學習單、建立活動、控制搶答。需要老師 PIN。' },
  { to: '/student', label: '學生', description: '輸入老師給的活動代碼，選擇自己的組別。' },
  { to: '/screen', label: '大螢幕', description: '投影在教室前方，顯示活動代碼與目前階段。' },
] as const;

/** 首頁：選擇身分（002 research R-10）。每個分頁各自選擇，同一台電腦可以開多個分頁扮演不同身分。 */
export function HomePage() {
  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">選擇身分</h1>
      <ul className="grid gap-4 md:grid-cols-3">
        {ROLES.map((role) => (
          <li key={role.to}>
            <Link
              to={role.to}
              aria-describedby={`role-${role.label}`}
              className="block h-full rounded-lg border-2 border-slate-900 p-6 text-slate-900 no-underline hover:bg-slate-100 hover:text-slate-900"
            >
              <span className="block text-3xl font-bold">{role.label}</span>
              <span id={`role-${role.label}`} className="mt-3 block text-lg">
                {role.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
