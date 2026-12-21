'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiBase } from '../../lib/api';
import { fmt } from '../../lib/site-i18n';
import type { WebTask, WebTasks } from '../../lib/user-api';
import { TaskCheck } from './checkbox';
import { useT } from './i18n';
import { dueInfo, Empty } from './parts';
import { State } from './state';
import { toast } from './toast';

type Status = 'OPEN' | 'DONE';

/** Optimistic: a task moves between the lists at once; on failure it moves back and a toast offers a retry. Completing offers an undo. */
export function TaskList({ initial }: { initial: WebTasks }) {
  const router = useRouter();
  const { t } = useT();
  const c = t.cab;
  const [tasks, setTasks] = useState(initial);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<string | null>(null);

  const move = (task: WebTask, status: Status) => {
    const moved: WebTask = { ...task, status, completedAt: status === 'DONE' ? new Date().toISOString() : null };
    setTasks(prev => {
      const open = prev.open.filter(x => x.id !== task.id);
      const done = prev.done.filter(x => x.id !== task.id);
      return status === 'DONE' ? { open, done: [moved, ...done] } : { open: [...open, moved].sort(byDue), done };
    });
    setFresh(task.id);
  };

  const save = async (task: WebTask, status: Status) => {
    setBusy(prev => new Set(prev).add(task.id));
    move(task, status);
    try {
      const res = await fetch(`${apiBase}/web/tasks/${task.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      if (res.status === 401) {
        toast(c.session, { tone: 'error' });
        return router.replace('/kirish');
      }
      if (!res.ok) throw new Error(String(res.status));
      if (status === 'DONE') toast(c.toastDone, { action: { label: c.undo, run: () => void save({ ...task, status: 'DONE' }, 'OPEN') } });
      else toast(c.toastReopened);
      router.refresh();
    } catch (e) {
      move(task, task.status as Status);
      toast(e instanceof TypeError ? c.offlineSave : c.saveFail, { tone: 'error', action: { label: c.again, run: () => void save(task, status) } });
    } finally {
      setBusy(prev => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const row = (task: WebTask) => {
    const due = dueInfo(task, c);
    const done = task.status === 'DONE';
    return (
      <div className={`s-task${done ? ' done' : ''}${fresh === task.id ? ' fresh' : ''}`} key={task.id}>
        <TaskCheck checked={done} busy={busy.has(task.id)} onToggle={() => save(task, done ? 'OPEN' : 'DONE')} label={fmt(done ? c.reopen : c.markDone, { title: task.title })} />
        <div className="s-row-body">
          <div className="s-row-title">{task.title}</div>
          <div className="s-row-meta">
            {task.owner && <span>{fmt(c.assignee, { name: task.owner })}</span>}
            {due && <span className={due.cls ? `s-badge ${due.cls}` : undefined}>{due.text}</span>}
          </div>
        </div>
      </div>
    );
  };

  const overdue = tasks.open.filter(x => x.dueDate && new Date(x.dueDate).getTime() < Date.now()).length;

  return (
    <>
      <section className="s-box">
        <div className="s-box-head">
          <h2>
            {c.open} <span className="s-count">{tasks.open.length}</span>
          </h2>
          {overdue > 0 && <span className="s-badge bad">{fmt(c.overdueN, { n: overdue })}</span>}
        </div>
        {tasks.open.length ? (
          <div className="s-list">{tasks.open.map(row)}</div>
        ) : tasks.done.length ? (
          <State kind="success" title={c.allDone} text={c.allDoneText} compact />
        ) : (
          <Empty title={c.noTasks} text={c.noTasksText} cta c={c} />
        )}
      </section>
      {tasks.done.length > 0 && (
        <section className="s-box">
          <div className="s-box-head">
            <h2>
              {c.done} <span className="s-count">{tasks.done.length}</span>
            </h2>
          </div>
          <div className="s-list">{tasks.done.map(row)}</div>
        </section>
      )}
    </>
  );
}

const byDue = (a: WebTask, b: WebTask) => (a.dueDate ? new Date(a.dueDate).getTime() : Infinity) - (b.dueDate ? new Date(b.dueDate).getTime() : Infinity) || a.createdAt.localeCompare(b.createdAt);
