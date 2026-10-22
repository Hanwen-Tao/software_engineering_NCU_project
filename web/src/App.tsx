import { Link, Route, Routes } from 'react-router';

/** 001 之後的 Phase 會把佔位頁換成真正的頁面（web/src/pages/teacher/）。 */
export function App() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b-2 border-slate-900 px-6 py-4">
        <Link to="/" className="text-2xl font-bold no-underline">
          課堂搶答系統
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/teacher/import" element={<PlaceholderPage title="匯入學習單" />} />
          <Route path="/teacher/question-sets" element={<PlaceholderPage title="題目集" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}

function HomePage() {
  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">老師功能</h1>
      <ul className="space-y-3">
        <li>
          <Link to="/teacher/import">匯入學習單</Link>
        </li>
        <li>
          <Link to="/teacher/question-sets">題目集</Link>
        </li>
      </ul>
    </section>
  );
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section>
      <h1 className="mb-4 text-3xl font-bold">{title}</h1>
      <p>這個頁面還在開發中。</p>
      <p className="mt-6">
        <Link to="/">回到首頁</Link>
      </p>
    </section>
  );
}

function NotFoundPage() {
  return (
    <section>
      <h1 className="mb-4 text-3xl font-bold">找不到這個頁面</h1>
      <p>請確認網址是否正確。</p>
      <p className="mt-6">
        <Link to="/">回到首頁</Link>
      </p>
    </section>
  );
}
