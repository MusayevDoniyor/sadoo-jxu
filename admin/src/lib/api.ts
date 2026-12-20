/**
 * The browser always talks to the same origin (`/api/*`); next.config.ts rewrites it to the backend.
 * This keeps the httpOnly session cookie first-party on the admin domain, so it also reaches server components.
 */
export const apiBase = '/api';
/** Server-side (server components) call the backend directly. */
const serverApiBase = `${(process.env.BACKEND_URL ?? 'http://localhost:7070').replace(/\/+$/, '')}/api`;

async function readError(res: Response) {
  const body = await res.json().catch(() => null);
  const msg = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
  return msg || `Xatolik (${res.status})`;
}

/** Browser-side call. The admin session lives in an httpOnly cookie set by the API. */
export async function clientApi<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...((init?.headers as Record<string, string>) || {}) },
    credentials: 'include',
  }).catch(() => {
    throw new Error('Server bilan aloqa yo‘q. Internet yoki backend holatini tekshiring.');
  });
  if (res.status === 401 && typeof window !== 'undefined') {
    window.location.href = '/login';
    throw new Error('Sessiya tugadi');
  }
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<T>;
}

/** Server-component call: forwards the incoming admin cookie to the API. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let cookieHeader = '';
  try {
    const { cookies } = await import('next/headers');
    cookieHeader = (await cookies()).toString();
  } catch {
    // client-side or build time
  }
  const response = await fetch(`${serverApiBase}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(cookieHeader ? { Cookie: cookieHeader } : {}), ...((init?.headers as Record<string, string>) || {}) },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json() as Promise<T>;
}

export type I18n = Partial<Record<'en' | 'ru', { name?: string; description?: string }>>;
export type Me = { id: string; email: string; name: string; role: 'ADMIN' | 'SUPER_ADMIN'; permissions: string[] };
export type Catalog = {
  features: { key: string; label: string }[];
  adminPermissions: { key: string; label: string }[];
  docTypes: { key: string; emoji: string; name: { uz: string; en: string; ru: string } }[];
  languages: string[];
};
export type Dashboard = {
  users: number;
  activeUsers: number;
  lessons: number;
  completed: number;
  activePlans: number;
  tasks: { open: number; overdue: number; done: number };
  documentsByType: Record<string, number>;
  appealCategories: Record<string, number>;
  appealUrgency: Record<string, number>;
  usersByLanguage: Record<string, number>;
};
export type Plan = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  i18n: I18n | null;
  price: number | string;
  yearlyPrice: number | string | null;
  durationDays: number;
  mediaMinutesLimit: number;
  youtubeLinksLimit: number;
  conversationsLimit: number;
  documentsLimit: number;
  features: string[];
  hasWatermark: boolean;
  aiModel: string;
  isActive: boolean;
  isPublic: boolean;
  sortOrder: number;
  _count?: { subscriptions: number };
};
export type ActivityLog = { id: string; action: string; entity: string; entityId: string | null; ip: string | null; createdAt: string; details?: unknown; admin?: { name: string; email: string } };
export type Transaction = { id: string; amount: number; type: string; note: string | null; createdAt: string; user?: { fullName: string | null; phone: string | null } };
export type SystemSettings = { id: number; maintenanceMode: boolean; registrationEnabled: boolean; botEnabled: boolean; defaultPlanSlug: string; referralBonusAmount: number; maxFileSizeMB: number; mediaRetentionMonths: number };
export type Paged<T> = { items: T[]; total: number; page: number; pages: number };
