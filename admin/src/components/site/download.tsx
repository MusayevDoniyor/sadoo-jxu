'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiBase } from '../../lib/api';
import { fmt } from '../../lib/site-i18n';
import { useT } from './i18n';
import { toast } from './toast';

const filenameFrom = (header: string | null, fallback: string) => {
  const star = header?.match(/filename\*=UTF-8''([^;]+)/i);
  if (star) return decodeURIComponent(star[1]);
  return header?.match(/filename="?([^";]+)"?/i)?.[1] ?? fallback;
};

/** PDF/DOCX buttons for one document. Generating a file takes a few seconds, so each button shows its own progress and failures become a toast instead of a raw error page. */
export function DownloadGroup({ lessonId, type, label }: { lessonId: string; type: string; label: string }) {
  const router = useRouter();
  const { t } = useT();
  const c = t.cab;
  const [busy, setBusy] = useState<string | null>(null);

  const download = async (format: 'PDF' | 'DOCX') => {
    if (busy) return;
    setBusy(format);
    try {
      const res = await fetch(`${apiBase}/exports/${lessonId}/documents/${type}?format=${format}`, { credentials: 'include' });
      if (res.status === 401) {
        toast(c.session, { tone: 'error' });
        router.replace('/kirish');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filenameFrom(res.headers.get('content-disposition'), `${label}.${format.toLowerCase()}`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast(fmt(c.downloaded, { label, format }));
    } catch (e) {
      toast(e instanceof TypeError ? c.offlineDl : c.dlFail, {
        tone: 'error',
        action: { label: c.again, run: () => void download(format) },
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <span className="s-dl-group">
      <span>{label}</span>
      {(['PDF', 'DOCX'] as const).map(f => (
        <button key={f} type="button" onClick={() => download(f)} disabled={busy !== null} aria-busy={busy === f || undefined} aria-label={fmt(c.dlAria, { label, format: f })}>
          {busy === f ? <i className="s-mini-spin" aria-hidden="true" /> : f}
        </button>
      ))}
    </span>
  );
}
