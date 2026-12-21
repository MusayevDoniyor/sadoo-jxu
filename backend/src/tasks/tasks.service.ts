import { Injectable, NotFoundException } from "@nestjs/common";
import { TaskStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ExtractedTask } from "../ai/document-templates";
import { matchAssignee } from "../bot/group-logic";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  /**
   * Replaces the open tasks previously extracted from the same lesson, so regenerating a document does not duplicate them.
   * For a material sent from a group, each task is tied to the group and, when its "responsible" names one known
   * member, assigned to that member.
   */
  async replaceFromDocument(
    userId: string,
    lessonId: string,
    tasks: ExtractedTask[],
  ) {
    await this.prisma.task.deleteMany({
      where: { userId, lessonId, status: TaskStatus.OPEN },
    });
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { groupId: true },
    });
    const groupId = lesson?.groupId ?? null;
    const members = groupId
      ? (
          await this.prisma.groupMember.findMany({
            where: { groupId, user: { isActive: true } },
            include: {
              user: {
                select: { id: true, fullName: true, telegramUsername: true },
              },
            },
          })
        ).map((m) => m.user)
      : [];
    const data = tasks
      .filter((t) => t.title?.trim())
      .map((t) => ({
        userId,
        lessonId,
        groupId,
        assigneeId: groupId ? matchAssignee(t.owner, members) : null,
        title: t.title.trim().slice(0, 500),
        owner: t.owner?.trim() || null,
        dueText: t.dueText?.trim() || null,
        // End of the given day in Tashkent (UTC+5)
        dueDate:
          t.dueDate && ISO_DATE.test(t.dueDate)
            ? new Date(`${t.dueDate}T18:59:59.000Z`)
            : null,
      }));
    if (data.length) await this.prisma.task.createMany({ data });
    return data.length;
  }

  /** Open tasks the user created or that were assigned to them in a group. */
  listOpen(userId: string) {
    return this.prisma.task.findMany({
      where: {
        status: TaskStatus.OPEN,
        OR: [{ userId }, { assigneeId: userId }],
      },
      orderBy: [
        { dueDate: { sort: "asc", nulls: "last" } },
        { createdAt: "asc" },
      ],
      take: 30,
    });
  }

  /** Open tasks of one Telegram group, with the assignee's name. */
  listGroupOpen(groupId: string) {
    return this.prisma.task.findMany({
      where: { groupId, status: TaskStatus.OPEN },
      orderBy: [
        { dueDate: { sort: "asc", nulls: "last" } },
        { createdAt: "asc" },
      ],
      include: {
        assignee: { select: { fullName: true, telegramUsername: true } },
      },
      take: 30,
    });
  }

  /** Tasks extracted from one material, with the assignee's Telegram id (to notify them). */
  listByLesson(lessonId: string) {
    return this.prisma.task.findMany({
      where: { lessonId, status: TaskStatus.OPEN },
      orderBy: { createdAt: "asc" },
      include: {
        assignee: {
          select: {
            id: true,
            fullName: true,
            telegramUsername: true,
            telegramId: true,
            language: true,
          },
        },
      },
    });
  }

  findById(taskId: string) {
    return this.prisma.task.findUnique({ where: { id: taskId } });
  }

  complete(taskId: string) {
    return this.prisma.task.update({
      where: { id: taskId },
      data: { status: TaskStatus.DONE, completedAt: new Date() },
    });
  }

  /** "I'll do it": an unassigned group task is taken by the member who pressed the button. Returns false if already taken. */
  async claim(taskId: string, userId: string) {
    const { count } = await this.prisma.task.updateMany({
      where: { id: taskId, assigneeId: null, status: TaskStatus.OPEN },
      data: { assigneeId: userId },
    });
    return count === 1;
  }

  /** The task's creator or its assignee can change its status from the private chat. */
  async setStatus(userId: string, taskId: string, status: TaskStatus) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, OR: [{ userId }, { assigneeId: userId }] },
    });
    if (!task) throw new NotFoundException("Task not found");
    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === TaskStatus.DONE ? new Date() : null,
      },
    });
  }

  /** Open tasks due within the next 24h (or already overdue) that were not reminded in the last 20h. */
  dueForReminder() {
    const now = Date.now();
    return this.prisma.task.findMany({
      where: {
        status: TaskStatus.OPEN,
        dueDate: { not: null, lte: new Date(now + 24 * 3_600_000) },
        OR: [
          { remindedAt: null },
          { remindedAt: { lt: new Date(now - 20 * 3_600_000) } },
        ],
        user: { isActive: true, telegramId: { not: null } },
      },
      include: {
        user: { select: { telegramId: true, language: true } },
        assignee: {
          select: {
            telegramId: true,
            language: true,
            isActive: true,
            fullName: true,
            telegramUsername: true,
          },
        },
        group: {
          select: {
            chatId: true,
            language: true,
            isActive: true,
            botPresent: true,
            groupReminders: true,
          },
        },
      },
      take: 200,
    });
  }

  markReminded(ids: string[]) {
    return this.prisma.task.updateMany({
      where: { id: { in: ids } },
      data: { remindedAt: new Date() },
    });
  }
}
