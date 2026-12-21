'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiBase } from '../../lib/api';
import type { WebTask, WebTasks } from '../../lib/user-api';
import { TaskCheck } from './checkbox';
import { dueInfo, Empty } from './parts';
import { State } from './state';
import { toast } from './toast';

type Status = 'OPEN' | 'DONE';

/** Optimistic: a task moves between the lists at once; on failure it moves back and a toast offers a retry. Completing offers an undo. */
export function TaskList({ initial }: { initial: WebTasks }) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initial);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<string | null>(null);

  const move = (task: WebTask, status: Status) => {
    const moved: WebTask = { ...task, status, completedAt: status === 'DONE' ? new Date().toISOString() : null };
    setTasks(prev => {
      const open = prev.open.filter(t => t.id !== task.id);
      const done = prev.done.filter(t => t.id !== task.id);
      return status === 'DONE' ? { open, done: [moved, ...done] } : { open: [...open, moved].sort(byDue), done };
    });
    setFresh(task.id);
  };

  const save = async (task: WebTask, status: Status) => {
    setBusy(prev => new Set(prev).add(task.id));
    move(task, status);
    try {
      const res = await fetch(`${apiBase}/web/tasks/${task.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) {
        toast('Sessiya tugadi. Qaytadan kiring.', { tone: 'error' });
        return router.replace('/kirish');
      }
      if (!res.ok) throw new Error(String(res.status));
      if (status === 'DONE') toast('Bajarildi deb belgilandi', { action: { label: 'Qaytarish', run: () => void save({ ...task, status: 'DONE' }, 'OPEN') } });
      else toast('Topshiriq qayta ochildi');
      router.refresh();
    } catch (e) {
      move(task, task.status as Status);
      toast(e instanceof TypeError ? 'Internet aloqasi yo‘q. O‘zgarish saqlanmadi.' : 'O‘zgarishni saqlab bo‘lmadi.', {
        tone: 'error',
        action: { label: 'Qayta', run: () => void save(task, status) },
      });
    } finally {
      setBusy(prev => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const row = (task: WebTask) => {
    const due = dueInfo(task);
    const done = task.status === 'DONE';
    return (
      <div className={`s-task${done ? ' done' : ''}${fresh === task.id ? ' fresh' : ''}`} key={task.id}>
        <TaskCheck
          checked={done}
          busy={busy.has(task.id)}
          onToggle={() => save(task, done ? 'OPEN' : 'DONE')}
          label={done ? `Qayta ochish: ${task.title}` : `Bajarildi deb belgilash: ${task.title}`}
        />
        <div className="s-row-body">
          <div className="s-row-title">{task.title}</div>
          <div className="s-row-meta">
            {task.owner && <span>Ijrochi: {task.owner}</span>}
            {due && <span className={due.cls ? `s-badge ${due.cls}` : undefined}>{due.text}</span>}
          </div>
        </div>
      </div>
    );
  };

  const overdue = tasks.open.filter(t => t.dueDate && new Date(t.dueDate).getTime() < Date.now()).length;

  return (
    <>
      <section className="s-box">
        <div className="s-box-head">
          <h2>
            Ochiq <span className="s-count">{tasks.open.length}</span>
          </h2>
          {overdue > 0 && <span className="s-badge bad">{overdue} ta muddati o‘tgan</span>}
        </div>
        {tasks.open.length ? (
          <div className="s-list">{tasks.open.map(row)}</div>
        ) : tasks.done.length ? (
          <State kind="success" title="Hammasi bajarilgan" text="Ochiq topshiriq qolmadi." compact />
        ) : (
          <Empty title="Topshiriqlar yo‘q" text="Topshiriqlar botda hujjat tayyorlanganda o‘zi paydo bo‘ladi." cta />
        )}
      </section>
      {tasks.done.length > 0 && (
        <section className="s-box">
          <div className="s-box-head">
            <h2>
              Bajarilgan <span className="s-count">{tasks.done.length}</span>
            </h2>
          </div>
          <div className="s-list">{tasks.done.map(row)}</div>
        </section>
      )}
    </>
  );
}

const byDue = (a: WebTask, b: WebTask) =>
  (a.dueDate ? new Date(a.dueDate).getTime() : Infinity) - (b.dueDate ? new Date(b.dueDate).getTime() : Infinity) || a.createdAt.localeCompare(b.createdAt);
