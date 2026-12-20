'use client';

import { CSSProperties, ReactNode, useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="ph">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="ph-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, actions, children, flush }: { title?: string; description?: string; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="card">
      {(title || actions) && (
        <div className="card-h">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={`card-b${flush ? ' flush' : ''}`}>{children}</div>
    </section>
  );
}

type Tone = 'accent' | 'info' | 'warn' | 'ok' | 'danger';

export function Stat({ label, value, meta, icon, tone = 'accent' }: { label: string; value: ReactNode; meta?: string; icon?: ReactNode; tone?: Tone }) {
  return (
    <div className={`card stat ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        {icon && <span className="stat-ico">{icon}</span>}
      </div>
      <div className="stat-val">{value}</div>
      {meta && <div className="stat-meta">{meta}</div>}
    </div>
  );
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {text}
    </div>
  );
}

export function Alert({ kind = 'danger', children }: { kind?: 'danger' | 'ok'; children: ReactNode }) {
  return (
    <div className={`alert ${kind}`}>
      {kind === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
      <div>{children}</div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="toggle-row">
      <div>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </div>
      <label className="toggle">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
        <span />
      </label>
    </div>
  );
}

export function CheckGrid({ options, value, onChange, showKey }: { options: { key: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; showKey?: boolean }) {
  return (
    <div className="check-grid">
      {options.map(o => {
        const on = value.includes(o.key);
        return (
          <label key={o.key} className={`check${on ? ' on' : ''}`}>
            <input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter(v => v !== o.key) : [...value, o.key])} />
            {o.label}
            {showKey && <code>{o.key}</code>}
          </label>
        );
      })}
    </div>
  );
}

export function Modal({ title, description, onClose, children, footer, wide }: { title: string; description?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-h">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="btn ghost icon sm" onClick={onClose} aria-label="Yopish">
            <X size={16} />
          </button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <span>
        Jami {total} · {page}/{pages}-sahifa
      </span>
      <div>
        <button className="btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Oldingi</button>
        <button className="btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Keyingi</button>
      </div>
    </div>
  );
}

/* ── Skeletons ─────────────────────────────────────── */
export function Sk({ w = '100%', h = 12, r = 6, style }: { w?: number | string; h?: number; r?: number; style?: CSSProperties }) {
  return <span className="sk" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />;
}

const WIDTHS = ['72%', '54%', '64%', '48%', '80%', '60%'];

export function SkeletonTable({ rows = 6, cols = 5, avatar }: { rows?: number; cols?: number; avatar?: boolean }) {
  return (
    <div className="table-wrap" aria-busy="true" aria-label="Yuklanmoqda">
      <table className="t">
        <thead>
          <tr>
            {Array.from({ length: cols }, (_, i) => (
              <th key={i}>
                <Sk w={i === 0 ? 90 : 60} h={10} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: cols }, (_, c) => (
                <td key={c}>
                  {c === 0 ? (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      {avatar && <Sk w={34} h={34} r={99} />}
                      <div style={{ flex: 1, display: 'grid', gap: 6 }}>
                        <Sk w={WIDTHS[r % WIDTHS.length]} />
                        <Sk w="40%" h={10} />
                      </div>
                    </div>
                  ) : (
                    <Sk w={WIDTHS[(r + c) % WIDTHS.length]} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonCard({ lines = 3, height }: { lines?: number; height?: number }) {
  return (
    <div className="card sk-card" style={height ? { minHeight: height } : undefined} aria-busy="true">
      <Sk w="45%" h={14} />
      <Sk w="30%" h={10} />
      <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
        {Array.from({ length: lines }, (_, i) => (
          <Sk key={i} w={WIDTHS[i % WIDTHS.length]} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonStats({ count = 5 }: { count?: number }) {
  return (
    <div className={`grid g-${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card stat" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Sk w="55%" h={10} />
            <Sk w={36} h={36} r={10} />
          </div>
          <Sk w="35%" h={26} />
          <Sk w="70%" h={10} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonHeader() {
  return (
    <div className="ph" aria-hidden="true">
      <div style={{ display: 'grid', gap: 10, width: 'min(420px, 100%)' }}>
        <Sk w="45%" h={24} />
        <Sk w="90%" h={12} />
      </div>
    </div>
  );
}
