import { Injectable } from '@nestjs/common';
import { LessonStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlansService } from '../plans/plans.service';
import { TasksService } from '../tasks/tasks.service';

const PAGE_SIZE = 20;

/** Read-mostly data for the public website cabinet. Everything is scoped to the signed-in user. */
@Injectable()
export class WebService {
  constructor(private prisma: PrismaService, private plans: PlansService, private tasks: TasksService) {}

  async me(userId: string) {
    const [user, dashboard, openTasks, documents] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { fullName: true, telegramUsername: true, position: true, unit: true, language: true, createdAt: true } }),
      this.plans.dashboard(userId),
      this.prisma.task.count({ where: { status: TaskStatus.OPEN, OR: [{ userId }, { assigneeId: userId }] } }),
      this.prisma.lesson.count({ where: { userId, status: { not: LessonStatus.DELETED } } }),
    ]);
    return { user, plan: dashboard.plan, usage: dashboard.usage, counts: { openTasks, documents } };
  }

  async documents(userId: string, page = 1) {
    const where = { userId, status: { not: LessonStatus.DELETED } };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.lesson.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
        select: { id: true, title: true, status: true, mediaType: true, durationSeconds: true, createdAt: true, analysis: true },
      }),
      this.prisma.lesson.count({ where }),
    ]);
    const items = rows.map(({ analysis, ...lesson }) => {
      const a = (analysis ?? {}) as { executiveSummary?: string; documents?: Record<string, unknown> };
      return { ...lesson, summary: a.executiveSummary?.slice(0, 280) ?? null, documentTypes: Object.keys(a.documents ?? {}) };
    });
    return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  }

  /** Tasks the user created or that were assigned to them in a group: open first, then recently done. */
  async taskList(userId: string) {
    const mine = { OR: [{ userId }, { assigneeId: userId }] };
    const select = { id: true, title: true, owner: true, dueText: true, dueDate: true, status: true, completedAt: true, createdAt: true };
    const [open, done] = await Promise.all([
      this.prisma.task.findMany({ where: { ...mine, status: TaskStatus.OPEN }, orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }], take: 100, select }),
      this.prisma.task.findMany({ where: { ...mine, status: TaskStatus.DONE }, orderBy: { completedAt: 'desc' }, take: 20, select }),
    ]);
    return { open, done };
  }

  setTaskStatus(userId: string, taskId: string, status: 'OPEN' | 'DONE') {
    return this.tasks.setStatus(userId, taskId, status === 'DONE' ? TaskStatus.DONE : TaskStatus.OPEN);
  }
}
