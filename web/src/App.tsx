import { Route, Routes } from 'react-router';
import { Layout, PlainLayout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ScreenEntryPage } from './pages/screen/ScreenEntryPage';
import { ScreenPage } from './pages/screen/ScreenPage';
import { StudentPage } from './pages/student/StudentPage';
import { ActivitiesPage } from './pages/teacher/ActivitiesPage';
import { ActivityControlPage } from './pages/teacher/ActivityControlPage';
import { ActivityCreatePage } from './pages/teacher/ActivityCreatePage';
import { ImportPage } from './pages/teacher/ImportPage';
import { QuestionSetsPage } from './pages/teacher/QuestionSetsPage';
import { TeacherGate } from './pages/teacher/TeacherGate';
import { TeacherHomePage } from './pages/teacher/TeacherHomePage';

/**
 * 路由（002 research R-10）：`/` 選擇身分；`/teacher` 開頭的頁面全部包在 `TeacherGate` 裡，
 * 通過老師 PIN 後才以老師版面顯示。學生使用一般頁框；大螢幕（`/screen`）是深色全螢幕，不使用頁框。
 */
export function App() {
  return (
    <Routes>
      <Route path="teacher" element={<TeacherGate />}>
        <Route element={<Layout />}>
          <Route index element={<TeacherHomePage />} />
          <Route path="activities" element={<ActivitiesPage />} />
          <Route path="activities/new" element={<ActivityCreatePage />} />
          <Route path="activities/:activityId" element={<ActivityControlPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="question-sets" element={<QuestionSetsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
      {/* 大螢幕投影用：深色全螢幕，不使用一般頁框。 */}
      <Route path="screen" element={<ScreenEntryPage />} />
      <Route path="screen/:code" element={<ScreenPage />} />
      <Route element={<PlainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="student" element={<StudentPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
