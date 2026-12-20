'use client';

import { useEffect, useState } from 'react';
import { clientApi, Me } from './api';

let cached: Promise<Me> | null = null;

/** Current admin (shared, fetched once per page load). `can()` is false until loaded, so guarded actions never flash. */
export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    cached ??= clientApi<Me>('/admin/me');
    cached.then(setMe).catch(() => {
      cached = null;
    });
  }, []);
  return { me, can: (perm: string) => !!me?.permissions.includes(perm) };
}

/** Call on logout so the next admin does not see the previous session's permissions. */
export function resetMe() {
  cached = null;
}
