export const LANGS = ['uz', 'en', 'ru'] as const;
export type Lang = (typeof LANGS)[number];

export function normalizeLang(code?: string | null): Lang {
  const c = (code || '').toLowerCase();
  if (c.startsWith('ru')) return 'ru';
  if (c.startsWith('en')) return 'en';
  return 'uz';
}

export const LANG_NAMES: Record<Lang, string> = { uz: "O'zbekcha", en: 'English', ru: 'Русский' };

/** Document types the bot can draft. Each one is gated by the `doc:<ID>` feature. */
export const DOC_TYPES = ['MEETING', 'APPEAL', 'EXPLANATION', 'DAILY_REPORT', 'FRAUD_CHECK'] as const;
export type DocType = (typeof DOC_TYPES)[number];

/** User-facing features a plan (or a per-user grant) can unlock. Admins edit these from the panel. */
export const FEATURES = [
  ...DOC_TYPES.map(d => `doc:${d}` as const),
  'tasks',
  'chat',
  'translate',
  'export:PDF',
  'export:DOCX',
  'export:TXT',
] as const;
export type Feature = (typeof FEATURES)[number];

export const FEATURE_LABELS: Record<string, string> = {
  'doc:MEETING': 'Majlis bayonnomasi',
  'doc:APPEAL': 'Fuqaro murojaati kartochkasi',
  'doc:EXPLANATION': 'Tushuntirish xati loyihasi',
  'doc:DAILY_REPORT': 'Kunlik xizmat hisoboti',
  'doc:FRAUD_CHECK': 'Firibgarlik tekshiruvi',
  tasks: 'Topshiriqlar nazorati',
  chat: 'Material bo‘yicha savol-javob',
  translate: 'Tarjima',
  'export:PDF': 'PDF eksport',
  'export:DOCX': 'DOCX eksport',
  'export:TXT': 'TXT eksport',
};

/** Admin panel permissions (RBAC). SUPER_ADMIN implicitly holds all of them. */
export const ADMIN_PERMISSIONS = [
  'dashboard.view',
  'users.view',
  'users.manage',
  'plans.manage',
  'tasks.view',
  'tasks.manage',
  'broadcast.send',
  'transactions.view',
  'logs.view',
  'settings.manage',
  'admins.manage',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  'dashboard.view': 'Dashboardni ko‘rish',
  'users.view': 'Foydalanuvchilarni ko‘rish',
  'users.manage': 'Foydalanuvchilarni boshqarish (tarif, ruxsat, bloklash)',
  'plans.manage': 'Tariflarni boshqarish (narx, limit, funksiya)',
  'tasks.view': 'Topshiriqlarni ko‘rish',
  'tasks.manage': 'Topshiriqlarni boshqarish (holat, muddat)',
  'broadcast.send': 'Botdan barcha foydalanuvchilarga xabar yuborish',
  'transactions.view': 'Tranzaksiyalarni ko‘rish',
  'logs.view': 'Faollik jurnalini ko‘rish',
  'settings.manage': 'Tizim sozlamalari',
  'admins.manage': 'Adminlar va rollarni boshqarish',
};
