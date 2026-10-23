import { Link } from 'react-router';

/** 老師首頁：活動、匯入學習單、題目集的入口。 */
export function TeacherHomePage() {
  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">老師功能</h1>
      <ul className="space-y-3">
        <li>
          <Link to="/teacher/activities">活動</Link>：選擇題目集、設定組別，建立搶答活動並控制開始與結束。
        </li>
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
