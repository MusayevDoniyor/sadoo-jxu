'use client';

import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export type SelectOption = { value: string; label: string; hint?: string };

/** Accessible custom dropdown. The list is portalled with fixed positioning so modals with overflow never clip it. */
export function Select({ value, onChange, options, placeholder = 'Tanlang' }: { value: string; onChange: (v: string) => void; options: SelectOption[]; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value);

  const place = () => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const height = Math.min(280, options.length * 44 + 12);
    const up = r.bottom + height + 8 > window.innerHeight && r.top > height + 8;
    setRect({ left: r.left, width: r.width, top: up ? r.top - height - 6 : r.bottom + 6, up });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    setActive(Math.max(0, options.findIndex(o => o.value === value)));
    const onMove = () => place();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!trigger.current?.contains(t) && !list.current?.contains(t)) setOpen(false);
    };
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
      document.removeEventListener('mousedown', onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const pick = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
    trigger.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open ? pick(active) : setOpen(true);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <>
      <button type="button" ref={trigger} className={`select-trigger${open ? ' open' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)} onKeyDown={onKey}>
        <span className={selected ? '' : 'muted'}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={16} />
      </button>
      {open &&
        rect &&
        createPortal(
          <div ref={list} role="listbox" className={`select-menu${rect.up ? ' up' : ''}`} style={{ left: rect.left, top: rect.top, width: rect.width }}>
            {options.map((o, i) => (
              <div
                key={o.value}
                data-i={i}
                role="option"
                aria-selected={o.value === value}
                className={`select-opt${i === active ? ' active' : ''}${o.value === value ? ' on' : ''}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={e => e.preventDefault()}
                onClick={e => {
                  e.preventDefault();
                  pick(i);
                }}
              >
                <div>
                  <div>{o.label}</div>
                  {o.hint && <small>{o.hint}</small>}
                </div>
                {o.value === value && <Check size={16} />}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
