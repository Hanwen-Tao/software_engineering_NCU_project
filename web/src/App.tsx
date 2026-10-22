import { Link, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { ImportPage } from './pages/teacher/ImportPage';
import { QuestionSetsPage } from './pages/teacher/QuestionSetsPage';

/** 路由：老師端頁面共用 Layout；002 起的學生與大螢幕畫面另外加在 Layout 之外。 */
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="teacher/import" element={<ImportPage />} />
        <Route path="teacher/question-sets" element={<QuestionSetsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function HomePage() {
  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">老師功能</h1>
      <ul className="space-y-3">
        <li>
          <Link to="/teacher/import">匯入學習單</Link>：貼上 Google 試算表網址，或上傳 .xlsx，辨識題目與作答格。
        </li>
        <li>
          <Link to="/teacher/question-sets">題目集</Link>：已匯入的學習單，建立搶答活動時從這裡選用。
        </li>
      </ul>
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
