import { Link, NavLink, Outlet } from 'react-router';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded px-3 py-1 font-bold ${isActive ? 'bg-slate-900 text-white no-underline hover:text-white' : 'text-blue-800'}`;

/** 老師端版面：標題與導覽（匯入學習單、題目集）。002 起的學生與大螢幕畫面另有自己的版面。 */
export function Layout() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b-2 border-slate-900 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-4">
          <Link to="/" className="text-2xl font-bold text-slate-900 no-underline hover:text-slate-900">
            課堂搶答系統
          </Link>
          <nav aria-label="老師功能">
            <ul className="flex flex-wrap gap-3">
              <li>
                <NavLink to="/teacher/import" className={navClass}>
                  匯入學習單
                </NavLink>
              </li>
              <li>
                <NavLink to="/teacher/question-sets" className={navClass}>
                  題目集
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
