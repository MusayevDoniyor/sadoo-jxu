import { Prisma, PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'node:crypto';

const prisma = new PrismaClient();

/** Same format as src/common/password.ts (kept inline so the seed has no Nest imports). */
const hashPassword = (password: string) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
};

const ALL_DOCS = ['doc:MEETING', 'doc:APPEAL', 'doc:EXPLANATION', 'doc:DAILY_REPORT', 'doc:FRAUD_CHECK'];
const ALL = [...ALL_DOCS, 'tasks', 'chat', 'translate', 'export:PDF', 'export:DOCX', 'export:TXT'];

/** Defaults only: plans are created once and afterwards managed from the admin panel (the seed never overwrites them). */
const plans: Prisma.PlanCreateInput[] = [
  {
    slug: 'FREE',
    name: 'Sinov',
    description: 'Bepul sinov tarifi',
    i18n: { en: { name: 'Trial', description: 'Free trial plan' }, ru: { name: 'Пробный', description: 'Бесплатный пробный тариф' } },
    price: 0,
    durationDays: 30,
    mediaMinutesLimit: 60,
    conversationsLimit: 30,
    documentsLimit: 10,
    features: ['doc:MEETING', 'doc:APPEAL', 'doc:FRAUD_CHECK', 'tasks', 'chat', 'export:PDF', 'export:DOCX'],
    hasWatermark: true,
    aiModel: 'gemini-2.5-flash',
    sortOrder: 0,
  },
  {
    slug: 'PRO',
    name: 'Xodim',
    description: 'Bitta xodim uchun to‘liq imkoniyatlar',
    i18n: { en: { name: 'Officer', description: 'Full feature set for one officer' }, ru: { name: 'Сотрудник', description: 'Полный набор функций для одного сотрудника' } },
    price: 49000,
    yearlyPrice: 490000,
    durationDays: 30,
    mediaMinutesLimit: 600,
    conversationsLimit: 500,
    documentsLimit: 0,
    features: ALL,
    hasWatermark: false,
    aiModel: 'gemini-2.5-flash',
    sortOrder: 1,
  },
  {
    slug: 'UNIT',
    name: 'Bo‘linma',
    description: 'Bo‘lim / tuman IIB uchun (20+ xodim), har bir xodimga biriktiriladi',
    i18n: { en: { name: 'Unit', description: 'Department plan (20+ officers), assigned per officer' }, ru: { name: 'Подразделение', description: 'Тариф для отдела / РУВД (от 20 сотрудников), на каждого сотрудника' } },
    price: 39000,
    yearlyPrice: 390000,
    durationDays: 30,
    mediaMinutesLimit: 600,
    conversationsLimit: 500,
    documentsLimit: 0,
    features: ALL,
    hasWatermark: false,
    aiModel: 'gemini-2.5-flash',
    sortOrder: 2,
  },
];

async function main() {
  await prisma.systemSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1, defaultPlanSlug: 'FREE' } });

  for (const plan of plans) {
    await prisma.plan.upsert({ where: { slug: plan.slug }, update: {}, create: plan });
  }

  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters');
    const existing = await prisma.admin.findUnique({ where: { email } });
    if (!existing) {
      await prisma.admin.create({ data: { email, name: process.env.ADMIN_NAME || 'Super Admin', role: 'SUPER_ADMIN', passwordHash: hashPassword(password) } });
      console.log(`Super admin created: ${email}`);
    } else if (!existing.passwordHash) {
      await prisma.admin.update({ where: { id: existing.id }, data: { passwordHash: hashPassword(password), role: 'SUPER_ADMIN', isActive: true } });
      console.log(`Super admin password set: ${email}`);
    }
  } else {
    console.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: no super admin bootstrapped.');
  }
}

main()
  .catch(err => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
