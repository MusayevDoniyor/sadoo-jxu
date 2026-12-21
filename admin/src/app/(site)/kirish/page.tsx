'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleCheck, Send, WifiOff } from 'lucide-react';
import { apiBase } from '../../../lib/api';
import { BOT_URL } from '../../../lib/site';
import { fmt } from '../../../lib/site-i18n';
import { LangSwitch, useT } from '../../../components/site/i18n';

type Request = { code: string; pin: string; botUrl: string; expiresAt: number };
type ErrKey = 'tooMany' | 'failed' | 'offline' | 'blocked' | 'generic';
type Phase = 'idle' | 'starting' | 'waiting' | 'expired' | 'approved';

const POLL_MS = 2000;

export default function SignIn() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [request, setRequest] = useState<Request | null>(null);
  const { t } = useT();
  const L = t.signin;
  const [error, setError] = useState<ErrKey | null>(null);
  const [left, setLeft] = useState(0);
  const [lost, setLost] = useState(false);
  const generation = useRef(0);

  // Already signed in → straight to the cabinet.
  useEffect(() => {
    fetch(`${apiBase}/web/me`, { credentials: 'include' })
      .then(r => r.ok && router.replace('/app'))
      .catch(() => {});
  }, [router]);

  const start = useCallback(async () => {
    const id = ++generation.current;
    setPhase('starting');
    setError(null);
    try {
      const res = await fetch(`${apiBase}/auth/web/start`, { method: 'POST', credentials: 'include' });
      if (!res.ok) throw new Error(res.status === 429 ? 'tooMany' : 'failed');
      const data = (await res.json()) as { code: string; pin: string; botUrl: string; expiresIn: number };
      if (id !== generation.current) return;
      setRequest({ code: data.code, pin: data.pin, botUrl: data.botUrl, expiresAt: Date.now() + data.expiresIn * 1000 });
      setPhase('waiting');
    } catch (e) {
      if (id !== generation.current) return;
      setPhase('idle');
      setError(e instanceof TypeError ? 'offline' : e instanceof Error && (e.message === 'tooMany' || e.message === 'failed') ? e.message : 'generic');
    }
  }, []);

  // Poll until the bot confirms; stop on expiry or when leaving the page.
  useEffect(() => {
    if (phase !== 'waiting' || !request) return;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      if (Date.now() >= request.expiresAt) return setPhase('expired');
      try {
        const res = await fetch(`${apiBase}/auth/web/poll/${encodeURIComponent(request.code)}`, { credentials: 'include' });
        if (stopped) return;
        if (res.ok) {
          const { status } = (await res.json()) as { status: 'pending' | 'approved' | 'expired' };
          setLost(false);
          if (status === 'approved') {
            stopped = true;
            setPhase('approved');
            setTimeout(() => {
              router.replace('/app');
              router.refresh();
            }, 700);
            return;
          }
          if (status === 'expired') return setPhase('expired');
        } else if (res.status === 401) {
          stopped = true;
          setPhase('idle');
          return setError('blocked');
        }
      } catch {
        // transient network error: say so, keep polling until the code expires
        if (!stopped) setLost(true);
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    let timer = setTimeout(tick, POLL_MS);
    const clock = setInterval(() => setLeft(Math.max(0, Math.ceil((request.expiresAt - Date.now()) / 1000))), 1000);
    setLeft(Math.max(0, Math.ceil((request.expiresAt - Date.now()) / 1000)));
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, [phase, request, router]);

  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <main className="s-auth">
      <div className="s-auth-card">
        <div className="s-auth-top">
        <Link href="/" className="s-logo" aria-label={t.nav.home}>
          <Image src="/logo-mark.png" alt="" width={32} height={32} priority />
          SADOO
        </Link>
        <LangSwitch />
        </div>

        <h1>{L.title}</h1>
        <p>{L.lead}</p>

        {phase === 'approved' ? (
          <div className="s-approved" role="status">
            <CircleCheck size={40} strokeWidth={1.6} aria-hidden="true" />
            <b>{L.approved}</b>
            <span>{L.opening}</span>
          </div>
        ) : phase === 'waiting' && request ? (
          <div className="s-swap">
            <div className="s-pin" aria-live="polite">
              <small>{L.pinHint}</small>
              <b>{request.pin}</b>
            </div>
            <a href={request.botUrl} target="_blank" rel="noopener noreferrer" className="s-btn solid" style={{ marginTop: 14 }}>
              <Send size={17} /> {L.confirm}
            </a>
            {lost ? (
              <div className="s-wait warn" role="status">
                <WifiOff size={14} aria-hidden="true" /> {fmt(L.lost, { time: mmss })}
              </div>
            ) : (
              <div className="s-wait" role="status">
                <span className="s-dot" /> {fmt(L.waiting, { time: mmss })}
              </div>
            )}
            <button type="button" className="s-btn outline sm" style={{ marginTop: 14 }} onClick={start}>
              {L.newCode}
            </button>
          </div>
        ) : (
          <div className="s-swap">
            <ol className="s-auth-steps">
              {L.steps.map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {phase === 'expired' && <div className="s-err warn">{L.expired}</div>}
            {error && (
              <div className="s-err" role="alert">
                {L[error]}
              </div>
            )}
            <button type="button" className="s-btn solid" style={{ marginTop: error || phase === 'expired' ? 16 : 0 }} onClick={start} disabled={phase === 'starting'}>
              {phase === 'starting' ? <i className="s-mini-spin light" aria-hidden="true" /> : <Send size={17} />}{' '}
              {phase === 'starting' ? L.starting : L.start}
            </button>
          </div>
        )}

        <p className="s-note">
          {L.notePre}{' '}
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            {L.noteLink}
          </a>{' '}
          {L.notePost}
        </p>
        <Link href="/" className="s-back">
          <ArrowLeft size={13} style={{ verticalAlign: -2 }} /> {L.back}
        </Link>
      </div>
    </main>
  );
}
