'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { State } from '../../components/site/state';

/** Catches failures of the cabinet layout (it lives one level up for that) and, re-exported, of the cabinet pages. */
export default function SiteError({ reset }: { error: Error; reset: () => void }) {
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
        title={offline ? 'Internet aloqasi yo‘q' : 'Sahifani yuklab bo‘lmadi'}
        text={offline ? 'Ulanish tiklangach qayta urinib ko‘ring.' : 'Server vaqtincha javob bermadi. Ma’lumotlaringiz joyida, bir ozdan so‘ng qayta urinib ko‘ring.'}
        action={
          <>
            <button type="button" className="s-btn solid sm" onClick={reset}>
              Qayta urinish
            </button>
            <Link href="/" className="s-btn outline sm">
              Bosh sahifa
            </Link>
          </>
        }
      />
    </div>
  );
}
