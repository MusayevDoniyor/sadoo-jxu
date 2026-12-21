import type { ReactNode } from 'react';
import { CircleAlert, Inbox, TriangleAlert, WifiOff, CircleCheck, Info } from 'lucide-react';

export type StateKind = 'empty' | 'error' | 'warning' | 'offline' | 'success';

const ICONS = { empty: Inbox, error: CircleAlert, warning: TriangleAlert, offline: WifiOff, success: CircleCheck };

/** A whole-area state: nothing to show, failed to load, offline, done. */
export function State({ kind = 'empty', title, text, action, compact }: { kind?: StateKind; title: string; text?: ReactNode; action?: ReactNode; compact?: boolean }) {
  const Icon = ICONS[kind];
  return (
    <div className={`s-state ${kind}${compact ? ' compact' : ''}`} role={kind === 'error' || kind === 'offline' ? 'alert' : undefined}>
      <span className="s-state-ico" aria-hidden="true">
        <Icon size={compact ? 20 : 24} strokeWidth={1.8} />
      </span>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {action && <div className="s-state-act">{action}</div>}
    </div>
  );
}

const NOTICE_ICONS = { info: Info, warn: TriangleAlert, danger: CircleAlert, ok: CircleCheck };

/** An inline banner above content: limits, expiring plan, partial failures. */
export function Notice({ tone = 'info', title, children, action }: { tone?: 'info' | 'warn' | 'danger' | 'ok'; title: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = NOTICE_ICONS[tone];
  return (
    <div className={`s-notice ${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
      <div>
        <b>{title}</b>
        {children && <p>{children}</p>}
      </div>
      {action && <div className="s-notice-act">{action}</div>}
    </div>
  );
}
