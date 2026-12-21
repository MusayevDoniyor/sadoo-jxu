import { TaskList } from '../../../../components/site/task-list';
import { userApi, WebTasks } from '../../../../lib/user-api';

export const metadata = { title: 'Topshiriqlar — SADOO' };

export default async function TasksPage() {
  const tasks = await userApi<WebTasks>('/web/tasks');
  return (
    <>
      <div className="s-page-head">
        <h1>Topshiriqlar</h1>
        <p>O‘zingiz yaratgan va guruhda sizga biriktirilgan topshiriqlar. Bajarilganini belgilang.</p>
      </div>
      <TaskList initial={tasks} />
    </>
  );
}
