export const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ru-RU') : '—');
export const fmtDateTime = (d?: string | null) => (d ? new Date(d).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const fmtMoney = (n: number | string | null | undefined) => `${Number(n ?? 0).toLocaleString('ru-RU')} so‘m`;
export const initials = (name?: string | null) =>
  (name || '?')
    .split(/\s+/)
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const DOC_LABELS: Record<string, string> = {
  MEETING: 'Majlis bayonnomasi',
  APPEAL: 'Murojaat kartochkasi',
  EXPLANATION: 'Tushuntirish xati',
  DAILY_REPORT: 'Kunlik hisobot',
  FRAUD_CHECK: 'Firibgarlik tekshiruvi',
};
export const CATEGORY_LABELS: Record<string, string> = {
  domestic_conflict: 'Oilaviy-maishiy nizo',
  theft: 'O‘g‘irlik',
  fraud: 'Firibgarlik',
  public_order: 'Jamoat tartibi',
  violence_threat: 'Zo‘ravonlik / tahdid',
  traffic: 'Yo‘l harakati',
  missing_person: 'Bedarak yo‘qolgan',
  minors: 'Voyaga yetmaganlar',
  neighbour_dispute: 'Qo‘shnilar nizosi',
  other: 'Boshqa',
};
export const URGENCY_LABELS: Record<string, string> = { low: 'Past', medium: 'O‘rta', high: 'Yuqori', critical: 'Kritik' };
export const LANG_LABELS: Record<string, string> = { uz: 'O‘zbekcha', en: 'English', ru: 'Русский' };
export const ACTION_LABELS: Record<string, string> = {
  ADMIN_LOGIN: 'Admin kirdi',
  ADMIN_LOGIN_FAILED: 'Kirish urinishi muvaffaqiyatsiz',
  USER_DELETED: 'Foydalanuvchi o‘chirildi',
  LESSON_DELETED: 'Material o‘chirildi',
  TASK_UPDATED: 'Topshiriq o‘zgartirildi',
  BROADCAST_SENT: 'Xabar tarqatildi',
  ADMIN_DELETED: 'Admin o‘chirildi',
  ADMIN_CREATED: 'Admin yaratildi',
  ADMIN_UPDATED: 'Admin o‘zgartirildi',
  PLAN_CREATED: 'Tarif yaratildi',
  PLAN_UPDATED: 'Tarif o‘zgartirildi',
  PLAN_ARCHIVED: 'Tarif arxivlandi',
  PLAN_DELETED: 'Tarif o‘chirildi',
  PLAN_ASSIGNED: 'Tarif biriktirildi',
  USER_UPDATED: 'Foydalanuvchi o‘zgartirildi',
  USER_FEEDBACK: 'Foydalanuvchi fikri',
  SETTINGS_UPDATED: 'Sozlamalar o‘zgartirildi',
  DOCUMENT_GENERATED: 'Hujjat yaratildi',
  GROUP_UPDATED: 'Guruh holati o‘zgartirildi',
};
export const TX_LABELS: Record<string, string> = { TOP_UP: 'To‘ldirish', PLAN_PURCHASE: 'Tarif', REFERRAL: 'Referal', BONUS: 'Bonus', ADJUSTMENT: 'Tuzatish' };

const MEDIA_LABELS: Record<string, string> = { VOICE: 'Ovozli xabar', AUDIO: 'Audio', VIDEO: 'Video', VIDEO_NOTE: 'Video xabar', IMAGE: 'Rasm', PDF: 'PDF', URL: 'Havola' };
export const mediaLabel = (t: string) => MEDIA_LABELS[t] ?? t;
export const fmtDuration = (s?: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : null);
