import type { Metadata } from 'next';
import { TaskList } from '../../../../components/site/task-list';
import { getCabinetDict, userApi, WebTasks } from '../../../../lib/user-api';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getCabinetDict()).t.meta.tasks };
}

export default async function TasksPage() {
  const [tasks, { t }] = await Promise.all([userApi<WebTasks>('/web/tasks'), getCabinetDict()]);
  return (
    <>
      <div className="s-page-head s-enter">
        <h1>{t.cab.tasksTitle}</h1>
        <p>{t.cab.tasksDesc}</p>
      </div>
      <TaskList initial={tasks} />
    </>
  );
}
