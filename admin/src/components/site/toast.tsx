'use client';

import { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useT } from './i18n';

type Toast = { id: number; tone: 'ok' | 'error'; text: string; action?: { label: string; run: () => void } };
const EVENT = 'sadoo:toast';
let seq = 0;

/** Fire-and-forget toast; rendered by the single <Toaster/> in the cabinet layout. */
export function toast(text: string, opts: { tone?: Toast['tone']; action?: Toast['action'] } = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<Toast>(EVENT, { detail: { id: ++seq, tone: opts.tone ?? 'ok', text, action: opts.action } }));
}

export function Toaster() {
  const { t: dict } = useT();
  const [items, setItems] = useState<Toast[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const all = timers.current;
    const dismiss = (id: number) => {
      setItems(list => list.filter(t => t.id !== id));
      clearTimeout(all.get(id));
      all.delete(id);
    };
    const onToast = (e: Event) => {
      const t = (e as CustomEvent<Toast>).detail;
      setItems(list => [...list.slice(-2), t]);
      all.set(
        t.id,
        setTimeout(() => dismiss(t.id), t.action ? 6000 : 3500),
      );
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      all.forEach(clearTimeout);
      all.clear();
    };
  }, []);

  const close = (id: number) => {
    setItems(list => list.filter(t => t.id !== id));
    clearTimeout(timers.current.get(id));
  };

  return (
    <div className="s-toasts" aria-live="polite" aria-atomic="false">
      {items.map(t => (
        <div key={t.id} className={`s-toast ${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>
          {t.tone === 'ok' ? <CircleCheck size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}
          <span>{t.text}</span>
          {t.action && (
            <button
              type="button"
              className="s-toast-act"
              onClick={() => {
                close(t.id);
                t.action!.run();
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" className="s-toast-x" onClick={() => close(t.id)} aria-label={dict.cab.close}>
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
