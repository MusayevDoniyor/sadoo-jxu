import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Admin, Prisma, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { BotService } from '../bot/bot.service';
import { GroupsService } from '../groups/groups.service';
import { hashPassword } from '../common/password';
import { ADMIN_PERMISSION_LABELS, ADMIN_PERMISSIONS, DOC_TYPES, FEATURE_LABELS, FEATURES, LANGS } from '../common/catalog';
import { DOCUMENT_TEMPLATES } from '../ai/document-templates';
import { AssignPlanDto, BroadcastDto, CreateAdminDto, PlanDto, SettingsDto, UpdateAdminDto, UpdateGroupDto, UpdateTaskDto, UpdateUserDto } from './admin.dto';

const PAGE = 25;
const publicAdmin = (a: Admin) => ({ id: a.id, email: a.email, name: a.name, role: a.role, permissions: a.permissions, isActive: a.isActive, lastLoginAt: a.lastLoginAt, createdAt: a.createdAt });

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService, private storage: StorageService, private bot: BotService, private groupsService: GroupsService) {}

  private log(admin: Admin, action: string, entity: string, entityId?: string, details?: Prisma.InputJsonValue) {
    return this.prisma.activityLog.create({ data: { adminId: admin.id, action, entity, entityId, details } }).catch(() => null);
  }

  // ---------------------------------------------------------------- telegram groups
  groups() {
    return this.groupsService.list();
  }

  async updateGroup(admin: Admin, id: string, dto: UpdateGroupDto) {
    const group = await this.groupsService.setActive(id, dto.isActive);
    await this.log(admin, 'GROUP_UPDATED', 'GROUP', id, { title: group.title, isActive: dto.isActive });
    return group;
  }

  me(admin: Admin) {
    return { ...publicAdmin(admin), permissions: admin.role === 'SUPER_ADMIN' ? [...ADMIN_PERMISSIONS] : admin.permissions };
  }

  catalog() {
    return {
      features: FEATURES.map(key => ({ key, label: FEATURE_LABELS[key] ?? key })),
      adminPermissions: ADMIN_PERMISSIONS.map(key => ({ key, label: ADMIN_PERMISSION_LABELS[key] })),
      docTypes: DOC_TYPES.map(key => ({ key, emoji: DOCUMENT_TEMPLATES[key].emoji, name: DOCUMENT_TEMPLATES[key].name })),
      languages: LANGS,
    };
  }

  // ---------------------------------------------------------------- dashboard
  async dashboard() {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const [users, activeUsers, lessons, completed, activePlans, openTasks, overdueTasks, doneTasks, byLang, completedLessons] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { lessons: { some: { createdAt: { gte: monthStart } } } } }),
      this.prisma.lesson.count({ where: { status: { not: 'DELETED' } } }),
      this.prisma.lesson.count({ where: { status: 'COMPLETED' } }),
      this.prisma.subscription.count({ where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } }),
      this.prisma.task.count({ where: { status: TaskStatus.OPEN } }),
      this.prisma.task.count({ where: { status: TaskStatus.OPEN, dueDate: { lt: now } } }),
      this.prisma.task.count({ where: { status: TaskStatus.DONE } }),
      this.prisma.user.groupBy({ by: ['language'], _count: true }),
      this.prisma.lesson.findMany({ where: { status: 'COMPLETED' }, select: { analysis: true } }),
    ]);

    const documentsByType: Record<string, number> = Object.fromEntries(DOC_TYPES.map(d => [d, 0]));
    // Counted from the documents actually stored on materials (not from the audit log, which can be purged).
    for (const l of completedLessons) {
      for (const type of Object.keys((l.analysis as any)?.documents ?? {})) if (type in documentsByType) documentsByType[type]++;
    }
    const appealCategories: Record<string, number> = {};
    const appealUrgency: Record<string, number> = {};
    for (const l of completedLessons) {
      const appeal = ((l.analysis as any)?.documents?.APPEAL?.data ?? null) as { category?: string; urgency?: string } | null;
      if (!appeal) continue;
      if (appeal.category) appealCategories[appeal.category] = (appealCategories[appeal.category] ?? 0) + 1;
      if (appeal.urgency) appealUrgency[appeal.urgency] = (appealUrgency[appeal.urgency] ?? 0) + 1;
    }
    return {
      users,
      activeUsers,
      lessons,
      completed,
      activePlans,
      tasks: { open: openTasks, overdue: overdueTasks, done: doneTasks },
      documentsByType,
      appealCategories,
      appealUrgency,
      usersByLanguage: Object.fromEntries(byLang.map(r => [r.language, r._count])),
    };
  }

  // ---------------------------------------------------------------- users
  async users(page = 1, search?: string) {
    const q = search?.trim();
    const where: Prisma.UserWhereInput = q
      ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { telegramUsername: { contains: q.replace(/^@/, ''), mode: 'insensitive' } }, { phone: { contains: q } }, { unit: { contains: q, mode: 'insensitive' } }] }
      : {};
    const now = new Date();
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        take: PAGE,
        skip: (Math.max(1, page) - 1) * PAGE,
        orderBy: { createdAt: 'desc' },
        include: {
          subscriptions: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, include: { plan: true }, take: 1, orderBy: { startsAt: 'desc' } },
          _count: { select: { lessons: true, tasks: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, pages: Math.ceil(total / PAGE) };
  }

  async user(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        subscriptions: { include: { plan: true }, orderBy: { startsAt: 'desc' }, take: 10 },
        usage: { orderBy: { period: 'desc' }, take: 6 },
        _count: { select: { lessons: true, tasks: true, referrals: true } },
      },
    });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    return user;
  }

  /** Materials and tasks of one user for the admin user card. */
  async userActivity(id: string) {
    await this.user(id);
    const [lessons, tasks] = await Promise.all([
      this.prisma.lesson.findMany({ where: { userId: id, status: { not: 'DELETED' } }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, title: true, status: true, mediaType: true, durationSeconds: true, createdAt: true, analysis: true } }),
      this.prisma.task.findMany({ where: { userId: id }, orderBy: [{ status: 'asc' }, { dueDate: { sort: 'asc', nulls: 'last' } }], take: 200 }),
    ]);
    return {
      lessons: lessons.map(({ analysis, ...l }) => {
        const a = (analysis ?? {}) as { executiveSummary?: string; documents?: Record<string, unknown> };
        return { ...l, summary: a.executiveSummary ? String(a.executiveSummary).slice(0, 240) : null, documents: Object.keys(a.documents ?? {}) };
      }),
      tasks,
    };
  }

  /** Permanently deletes one material, the tasks extracted from it and its stored media. */
  async deleteLesson(admin: Admin, id: string) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id }, select: { id: true, userId: true, title: true, mediaUrl: true, mediaFileId: true } });
    if (!lesson) throw new NotFoundException('Material topilmadi');
    const [tasks] = await this.prisma.$transaction([this.prisma.task.deleteMany({ where: { lessonId: id } }), this.prisma.lesson.delete({ where: { id } })]);
    await this.storage.remove(lesson.mediaUrl ?? undefined, lesson.mediaFileId ?? undefined).catch(() => null);
    await this.log(admin, 'LESSON_DELETED', 'LESSON', id, { userId: lesson.userId, title: lesson.title, tasks: tasks.count });
    return { ok: true };
  }

  async updateUser(admin: Admin, id: string, dto: UpdateUserDto) {
    await this.user(id);
    const updated = await this.prisma.user.update({ where: { id }, data: dto });
    await this.log(admin, 'USER_UPDATED', 'USER', id, dto as Prisma.InputJsonValue);
    return updated;
  }

  /** Permanently deletes a bot user with all materials, tasks, subscriptions and stored media. */
  async deleteUser(admin: Admin, id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, include: { lessons: { select: { mediaUrl: true, mediaFileId: true } } } });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    await this.prisma.$transaction([
      this.prisma.referralReward.deleteMany({ where: { OR: [{ referrerId: id }, { inviteeId: id }] } }),
      this.prisma.user.updateMany({ where: { referredById: id }, data: { referredById: null } }),
      this.prisma.user.delete({ where: { id } }),
    ]);
    for (const l of user.lessons) await this.storage.remove(l.mediaUrl ?? undefined, l.mediaFileId ?? undefined).catch(() => null);
    await this.log(admin, 'USER_DELETED', 'USER', id, { telegramId: user.telegramId?.toString() ?? null, name: user.fullName, username: user.telegramUsername, materials: user.lessons.length });
    return { ok: true };
  }

  async assignPlan(admin: Admin, userId: string, dto: AssignPlanDto) {
    const [user, plan] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.plan.findUnique({ where: { slug: dto.planSlug } }),
    ]);
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    if (!plan) throw new NotFoundException('Tarif topilmadi');
    const days = dto.durationDays ?? plan.durationDays;
    const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000) : null;
    // End any currently running subscription so the new one is the only active plan
    await this.prisma.subscription.updateMany({ where: { userId, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, data: { expiresAt: new Date() } });
    const subscription = await this.prisma.subscription.create({ data: { userId, planId: plan.id, expiresAt }, include: { plan: true } });
    await this.prisma.transaction.create({ data: { userId, amount: plan.price, type: 'PLAN_PURCHASE', note: `${plan.name} (${days || '∞'} kun) — ${admin.email}` } });
    await this.log(admin, 'PLAN_ASSIGNED', 'USER', userId, { plan: plan.slug, days });
    return subscription;
  }

  // ---------------------------------------------------------------- plans
  plans() {
    return this.prisma.plan.findMany({ orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }], include: { _count: { select: { subscriptions: true } } } });
  }

  async createPlan(admin: Admin, dto: PlanDto) {
    if (!dto.slug || !dto.name) throw new BadRequestException('slug va name majburiy');
    if (await this.prisma.plan.findUnique({ where: { slug: dto.slug } })) throw new ConflictException('Bu slug band');
    const plan = await this.prisma.plan.create({ data: { ...dto, slug: dto.slug, name: dto.name, i18n: dto.i18n as Prisma.InputJsonValue } });
    await this.log(admin, 'PLAN_CREATED', 'PLAN', plan.id, dto as unknown as Prisma.InputJsonValue);
    return plan;
  }

  async updatePlan(admin: Admin, id: string, dto: PlanDto) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Tarif topilmadi');
    if (dto.slug && dto.slug !== plan.slug) throw new BadRequestException('Slug o‘zgartirilmaydi');
    const settings = await this.prisma.systemSettings.findUnique({ where: { id: 1 } });
    if (dto.isActive === false && settings?.defaultPlanSlug === plan.slug) throw new BadRequestException('Standart tarifni o‘chirib bo‘lmaydi');
    const { slug: _slug, ...data } = dto;
    const updated = await this.prisma.plan.update({ where: { id }, data: { ...data, i18n: dto.i18n as Prisma.InputJsonValue } });
    await this.log(admin, 'PLAN_UPDATED', 'PLAN', id, { before: { price: Number(plan.price), features: plan.features }, after: dto } as unknown as Prisma.InputJsonValue);
    return updated;
  }

  async deletePlan(admin: Admin, id: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id }, include: { _count: { select: { subscriptions: true } } } });
    if (!plan) throw new NotFoundException('Tarif topilmadi');
    const settings = await this.prisma.systemSettings.findUnique({ where: { id: 1 } });
    if (settings?.defaultPlanSlug === plan.slug) throw new BadRequestException('Standart tarifni o‘chirib bo‘lmaydi');
    if (plan._count.subscriptions > 0) {
      await this.prisma.plan.update({ where: { id }, data: { isActive: false, isPublic: false } });
      await this.log(admin, 'PLAN_ARCHIVED', 'PLAN', id);
      return { archived: true };
    }
    await this.prisma.plan.delete({ where: { id } });
    await this.log(admin, 'PLAN_DELETED', 'PLAN', id, { slug: plan.slug });
    return { deleted: true };
  }

  // ---------------------------------------------------------------- tasks
  async tasks(page = 1, status?: string) {
    const where: Prisma.TaskWhereInput = status === 'OVERDUE' ? { status: TaskStatus.OPEN, dueDate: { lt: new Date() } } : status && status in TaskStatus ? { status: status as TaskStatus } : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({ where, take: PAGE, skip: (Math.max(1, page) - 1) * PAGE, orderBy: [{ status: 'asc' }, { dueDate: { sort: 'asc', nulls: 'last' } }], include: { user: { select: { fullName: true, unit: true, position: true, telegramUsername: true } } } }),
      this.prisma.task.count({ where }),
    ]);
    return { items, total, page, pages: Math.ceil(total / PAGE) };
  }

  async updateTask(admin: Admin, id: string, dto: UpdateTaskDto) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Topshiriq topilmadi');
    const data: Prisma.TaskUpdateInput = {};
    if (dto.status) {
      data.status = dto.status as TaskStatus;
      data.completedAt = dto.status === 'DONE' ? new Date() : null;
    }
    if (dto.dueDate !== undefined) {
      data.dueDate = dto.dueDate ? new Date(`${dto.dueDate}T18:00:00+05:00`) : null;
      data.remindedAt = null; // a new deadline gets a fresh reminder
    }
    const updated = await this.prisma.task.update({ where: { id }, data });
    await this.log(admin, 'TASK_UPDATED', 'TASK', id, { ...dto, title: task.title.slice(0, 120) });
    return updated;
  }

  // ---------------------------------------------------------------- broadcast
  async broadcast(admin: Admin, dto: BroadcastDto) {
    const language = dto.language && dto.language !== 'all' ? dto.language : undefined;
    const recipients = await this.prisma.user.count({ where: { isActive: true, telegramId: { not: null }, ...(language ? { language } : {}) } });
    // Sending runs in the background (≈20 msg/s); the result is written to the activity log when finished.
    void this.bot
      .broadcast(dto.text, language)
      .then(r => this.log(admin, 'BROADCAST_SENT', 'BOT', undefined, { ...r, language: language ?? 'all', text: dto.text.slice(0, 500) }))
      .catch(() => null);
    return { recipients };
  }

  // ---------------------------------------------------------------- admins (RBAC)
  async admins() {
    return (await this.prisma.admin.findMany({ orderBy: { createdAt: 'asc' } })).map(publicAdmin);
  }

  async createAdmin(actor: Admin, dto: CreateAdminDto) {
    if (dto.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new ForbiddenException('Faqat SUPER_ADMIN super admin yarata oladi');
    const email = dto.email.toLowerCase().trim();
    if (await this.prisma.admin.findUnique({ where: { email } })) throw new ConflictException('Bu email allaqachon mavjud');
    const admin = await this.prisma.admin.create({ data: { email, name: dto.name, role: dto.role, permissions: dto.permissions ?? [], passwordHash: await hashPassword(dto.password) } });
    await this.log(actor, 'ADMIN_CREATED', 'ADMIN', admin.id, { email, role: dto.role, permissions: dto.permissions ?? [] });
    return publicAdmin(admin);
  }

  async updateAdmin(actor: Admin, id: string, dto: UpdateAdminDto) {
    const target = await this.prisma.admin.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Admin topilmadi');
    if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new ForbiddenException('Super adminni faqat super admin o‘zgartiradi');
    if (dto.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new ForbiddenException('Faqat SUPER_ADMIN rol bera oladi');
    if (actor.id === id && (dto.isActive === false || (dto.role && dto.role !== actor.role))) throw new BadRequestException('O‘zingizni bloklay yoki rolingizni pasaytira olmaysiz');
    if (target.role === 'SUPER_ADMIN' && (dto.role === 'ADMIN' || dto.isActive === false)) {
      const supers = await this.prisma.admin.count({ where: { role: 'SUPER_ADMIN', isActive: true } });
      if (supers <= 1) throw new BadRequestException('Kamida bitta faol SUPER_ADMIN qolishi kerak');
    }
    const { password, ...rest } = dto;
    const updated = await this.prisma.admin.update({ where: { id }, data: { ...rest, ...(password ? { passwordHash: await hashPassword(password) } : {}) } });
    await this.log(actor, 'ADMIN_UPDATED', 'ADMIN', id, { ...rest, passwordChanged: !!password });
    return publicAdmin(updated);
  }

  // ---------------------------------------------------------------- logs, transactions, settings
  async logs(page = 1, filter: { action?: string; adminId?: string; from?: string; to?: string } = {}) {
    const day = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
    const from = day(filter.from);
    const to = day(filter.to);
    const where: Prisma.ActivityLogWhereInput = {
      ...(filter.action ? { action: filter.action } : {}),
      ...(filter.adminId ? { adminId: filter.adminId } : {}),
      ...(from || to ? { createdAt: { ...(from ? { gte: new Date(`${from}T00:00:00+05:00`) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59.999+05:00`) } : {}) } } : {}),
    };
    const [items, total, admins, actions] = await this.prisma.$transaction([
      this.prisma.activityLog.findMany({ where, take: 50, skip: (Math.max(1, page) - 1) * 50, orderBy: { createdAt: 'desc' }, include: { admin: { select: { name: true, email: true } } } }),
      this.prisma.activityLog.count({ where }),
      this.prisma.admin.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: 'asc' } }),
      this.prisma.activityLog.findMany({ distinct: ['action'], select: { action: true }, orderBy: { action: 'asc' } }),
    ]);
    return { items, total, page, pages: Math.ceil(total / 50), admins, actions: actions.map(a => a.action) };
  }

  async deleteAdmin(actor: Admin, id: string) {
    const target = await this.prisma.admin.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Admin topilmadi');
    if (target.id === actor.id) throw new BadRequestException('O‘zingizni o‘chira olmaysiz');
    if (target.role === 'SUPER_ADMIN') {
      if (actor.role !== 'SUPER_ADMIN') throw new ForbiddenException('Super adminni faqat super admin o‘chiradi');
      const supers = await this.prisma.admin.count({ where: { role: 'SUPER_ADMIN', isActive: true, id: { not: id } } });
      if (supers < 1) throw new BadRequestException('Kamida bitta faol SUPER_ADMIN qolishi kerak');
    }
    await this.prisma.admin.delete({ where: { id } }); // its log rows keep the history with adminId = NULL
    await this.log(actor, 'ADMIN_DELETED', 'ADMIN', id, { email: target.email, role: target.role });
    return { ok: true };
  }

  async transactions(page = 1) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({ take: 50, skip: (Math.max(1, page) - 1) * 50, orderBy: { createdAt: 'desc' }, include: { user: { select: { fullName: true, phone: true, telegramUsername: true } } } }),
      this.prisma.transaction.count(),
    ]);
    return { items, total, page, pages: Math.ceil(total / 50) };
  }

  getSettings() {
    return this.prisma.systemSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  }

  async updateSettings(admin: Admin, dto: SettingsDto) {
    if (dto.defaultPlanSlug) {
      const plan = await this.prisma.plan.findUnique({ where: { slug: dto.defaultPlanSlug } });
      if (!plan?.isActive) throw new BadRequestException('Standart tarif faol bo‘lishi kerak');
    }
    const settings = await this.prisma.systemSettings.upsert({ where: { id: 1 }, update: dto, create: { id: 1, ...dto } });
    await this.log(admin, 'SETTINGS_UPDATED', 'SYSTEM', '1', dto as Prisma.InputJsonValue);
    return settings;
  }
}
