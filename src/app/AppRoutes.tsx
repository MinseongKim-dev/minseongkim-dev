import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';

const TodayPage = lazy(() => import('@/pages/today/TodayPage').then((m) => ({ default: m.TodayPage })));
const LibraryPage = lazy(() => import('@/pages/library/LibraryPage').then((m) => ({ default: m.LibraryPage })));
const ProjectsPage = lazy(() => import('@/pages/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
// v1 화면은 새 디자인으로 옮기기 전까지 그대로 연결한다.
const ScheduleView = lazy(() => import('@/modules/schedule/ScheduleView').then((m) => ({ default: m.ScheduleView })));
const LearningView = lazy(() => import('@/modules/learning/LearningView').then((m) => ({ default: m.LearningView })));
const CareerView = lazy(() => import('@/modules/career/CareerView').then((m) => ({ default: m.CareerView })));
const TasksView = lazy(() => import('@/modules/tasks/TasksView').then((m) => ({ default: m.TasksView })));

export function AppRoutes() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/app" element={<AppShell />}>
          <Route index element={<Navigate to="today" replace />} />
          <Route path="today" element={<TodayPage />} />
          <Route path="plan" element={<ScheduleView />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="goals" element={<LearningView />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="career" element={<CareerView />} />
          <Route path="tasks" element={<TasksView />} />
        </Route>
        <Route path="*" element={<Navigate to="/app/today" replace />} />
      </Routes>
    </Suspense>
  );
}
