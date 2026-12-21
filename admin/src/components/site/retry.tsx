'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { RotateCw } from 'lucide-react';
import { useT } from './i18n';

/** Re-runs the server components of the current page. */
export function RetryButton() {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="s-btn outline sm" onClick={() => start(() => router.refresh())} disabled={pending}>
      <RotateCw size={14} className={pending ? 's-spin' : undefined} /> {pending ? t.cab.loading : t.cab.retry}
    </button>
  );
}
