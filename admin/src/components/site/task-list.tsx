'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { apiBase } from '../../lib/api';
import type { WebTask, WebTasks } from '../../lib/user-api';
import { dueInfo, Empty } from './parts';

export function TaskList({ initial }: { initial: WebTasks }) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initial);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (task: WebTask) => {
    const status = task.status === 'OPEN' ? 'DONE' : 'OPEN';
    setPending(task.id);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/web/tasks/${task.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) return router.replace('/kirish');
      if (!res.ok) throw new Error();
      const moved = { ...task, status, completedAt: status === 'DONE' ? new Date().toISOString() : null } as WebTask;
      setTasks(prev => ({
        open: status === 'DONE' ? prev.open.filter(t => t.id !== task.id) : [...prev.open, moved],
        done: status === 'DONE' ? [moved, ...prev.done] : prev.done.filter(t => t.id !== task.id),
      }));
      router.refresh();
    } catch {
      setError('Holatni saqlab bo‘lmadi. Qayta urinib ko‘ring.');
    } finally {
      setPending(null);
    }
  };

  const row = (task: WebTask) => {
    const due = dueInfo(task);
    const done = task.status === 'DONE';
    return (
      <div className={`s-task${done ? ' done' : ''}`} key={task.id}>
        <button
          type="button"
          className={`s-check${done ? ' on' : ''}`}
          onClick={() => toggle(task)}
          disabled={pending === task.id}
          aria-label={done ? 'Qayta ochish' : 'Bajarildi deb belgilash'}
          aria-pressed={done}
        >
          <Check size={16} strokeWidth={3} />
        </button>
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

  return (
    <>
      {error && (
        <div className="s-err" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      <section className="s-box">
        <div className="s-box-head">
          <h2>Ochiq ({tasks.open.length})</h2>
        </div>
        {tasks.open.length ? (
          <div className="s-list">{tasks.open.map(row)}</div>
        ) : (
          <Empty title="Ochiq topshiriq yo‘q" text="Yangi topshiriqlar botda hujjat tayyorlanganda paydo bo‘ladi." cta />
        )}
      </section>
      {tasks.done.length > 0 && (
        <section className="s-box">
          <div className="s-box-head">
            <h2>Bajarilgan</h2>
          </div>
          <div className="s-list">{tasks.done.map(row)}</div>
        </section>
      )}
    </>
  );
}
