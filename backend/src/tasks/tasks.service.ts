import { Injectable, NotFoundException } from '@nestjs/common';
import { TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ExtractedTask } from '../ai/document-templates';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  /** Replaces the open tasks previously extracted from the same lesson, so regenerating a document does not duplicate them. */
  async replaceFromDocument(userId: string, lessonId: string, tasks: ExtractedTask[]) {
    await this.prisma.task.deleteMany({ where: { userId, lessonId, status: TaskStatus.OPEN } });
    const data = tasks
      .filter(t => t.title?.trim())
      .map(t => ({
        userId,
        lessonId,
        title: t.title.trim().slice(0, 500),
        owner: t.owner?.trim() || null,
        dueText: t.dueText?.trim() || null,
        // End of the given day in Tashkent (UTC+5)
        dueDate: t.dueDate && ISO_DATE.test(t.dueDate) ? new Date(`${t.dueDate}T18:59:59.000Z`) : null,
      }));
    if (data.length) await this.prisma.task.createMany({ data });
    return data.length;
  }

  listOpen(userId: string) {
    return this.prisma.task.findMany({
      where: { userId, status: TaskStatus.OPEN },
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      take: 30,
    });
  }

  async setStatus(userId: string, taskId: string, status: TaskStatus) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, userId } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.task.update({ where: { id: taskId }, data: { status, completedAt: status === TaskStatus.DONE ? new Date() : null } });
  }

  /** Open tasks due within the next 24h (or already overdue) that were not reminded in the last 20h. */
  dueForReminder() {
    const now = Date.now();
    return this.prisma.task.findMany({
      where: {
        status: TaskStatus.OPEN,
        dueDate: { not: null, lte: new Date(now + 24 * 3_600_000) },
        OR: [{ remindedAt: null }, { remindedAt: { lt: new Date(now - 20 * 3_600_000) } }],
        user: { isActive: true, telegramId: { not: null } },
      },
      include: { user: { select: { telegramId: true, language: true } } },
      take: 200,
    });
  }

  markReminded(ids: string[]) {
    return this.prisma.task.updateMany({ where: { id: { in: ids } }, data: { remindedAt: new Date() } });
  }
}
