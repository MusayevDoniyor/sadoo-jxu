'use client';

/** Task checkbox: a 24px box inside a 40px hit area; the tick draws itself when checked and shows a spinner while saving. */
export function TaskCheck({ checked, busy, onToggle, label }: { checked: boolean; busy?: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-busy={busy || undefined}
      aria-label={label}
      className={`s-cb${checked ? ' on' : ''}${busy ? ' busy' : ''}`}
      onClick={onToggle}
      disabled={busy}
    >
      <span className="s-cb-box">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 10.5l3.2 3.2L15 6.8" pathLength={1} />
        </svg>
      </span>
    </button>
  );
}
