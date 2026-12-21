import { cache } from 'react';
import { redirect } from 'next/navigation';

/** Website users sign in through the bot; their session is the httpOnly `user_token` cookie, forwarded here on the server. */
const base = `${(process.env.BACKEND_URL ?? 'http://localhost:7070').replace(/\/+$/, '')}/api`;

export type Usage = [used: number, limit: number];
export type WebMe = {
  user: { fullName: string | null; telegramUsername: string | null; position: string | null; unit: string | null; language: string; createdAt: string };
  plan: { slug: string; name: string; i18n: Record<string, { name?: string }> | null; expiresAt: string | null };
  usage: { mediaMinutes: Usage; youtubeLinks: Usage; conversations: Usage; documents: Usage };
  counts: { openTasks: number; documents: number };
};
export type WebDocument = {
  id: string;
  title: string;
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'DELETED';
  mediaType: string;
  durationSeconds: number | null;
  createdAt: string;
  summary: string | null;
  documentTypes: string[];
};
export type WebTask = {
  id: string;
  title: string;
  owner: string | null;
  dueText: string | null;
  dueDate: string | null;
  status: 'OPEN' | 'DONE' | 'CANCELLED';
  completedAt: string | null;
  createdAt: string;
};
export type WebTasks = { open: WebTask[]; done: WebTask[] };
export type WebDocuments = { items: WebDocument[]; total: number; page: number; pages: number };

export async function userApi<T>(path: string): Promise<T> {
  const { cookies } = await import('next/headers');
  const res = await fetch(`${base}${path}`, { headers: { Cookie: (await cookies()).toString() }, cache: 'no-store' }).catch(() => null);
  if (!res) throw new Error('Server bilan aloqa yo‘q. Birozdan so‘ng qayta urinib ko‘ring.');
  if (res.status === 401) redirect('/kirish');
  if (!res.ok) throw new Error(`Xatolik (${res.status})`);
  return res.json() as Promise<T>;
}

/** One request per render, shared by the cabinet layout and its pages. */
export const getMe = cache(() => userApi<WebMe>('/web/me'));

/** Cabinet language: the visitor's choice, else the language they use in the bot. */
export const getCabinetDict = cache(async () => {
  const { getSiteDict } = await import('./site-lang');
  const me = await getMe();
  return getSiteDict(me.user.language);
});
