'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useT } from '../../components/site/i18n';
import { State } from '../../components/site/state';

/** Catches failures of the cabinet layout (it lives one level up for that) and, re-exported, of the cabinet pages. */
export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  const c = t.cab;
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  return (
    <div className="s-error">
      <State
        kind={offline ? 'offline' : 'error'}
        title={offline ? c.offTitle : c.errTitle}
        text={offline ? c.offText : c.errText}
        action={
          <>
            <button type="button" className="s-btn solid sm" onClick={reset}>
              {c.retry}
            </button>
            <Link href="/" className="s-btn outline sm">
              {c.home}
            </Link>
          </>
        }
      />
    </div>
  );
}
