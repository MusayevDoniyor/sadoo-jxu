-- One-time data fix: tariffs per BUSINESS_PLAN §5.2 (the old UNIT 29 000 / 3 000 min was loss-making).
-- The seed never overwrites existing plans, so existing databases are updated here. Running subscriptions keep their dates.
UPDATE "Plan" SET "mediaMinutesLimit" = 60, "documentsLimit" = 10, "updatedAt" = NOW() WHERE "slug" = 'FREE';

UPDATE "Plan" SET "price" = 49000, "yearlyPrice" = 490000, "mediaMinutesLimit" = 600, "updatedAt" = NOW() WHERE "slug" = 'PRO';

UPDATE "Plan" SET
  "price" = 39000,
  "yearlyPrice" = 390000,
  "durationDays" = 30,
  "mediaMinutesLimit" = 600,
  "conversationsLimit" = 500,
  "description" = 'Bo‘lim / tuman IIB uchun (20+ xodim), har bir xodimga biriktiriladi',
  "i18n" = '{"en":{"name":"Unit","description":"Department plan (20+ officers), assigned per officer"},"ru":{"name":"Подразделение","description":"Тариф для отдела / РУВД (от 20 сотрудников), на каждого сотрудника"}}'::jsonb,
  "updatedAt" = NOW()
WHERE "slug" = 'UNIT';
