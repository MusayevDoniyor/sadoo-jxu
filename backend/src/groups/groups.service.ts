import { Injectable, NotFoundException } from '@nestjs/common';
import { Group } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type GroupSettings = Pick<Group, 'language' | 'deliverDocs' | 'whoCanUse' | 'groupReminders'>;

/** Telegram groups the bot works in (group mode): membership, settings and the members it has seen. */
@Injectable()
export class GroupsService {
  constructor(private prisma: PrismaService) {}

  findByChat(chatId: number | bigint) {
    return this.prisma.group.findUnique({ where: { chatId: BigInt(chatId) } });
  }

  /** The bot was added (or is seen again): create the group or mark the bot present again. Admin blocking (isActive) is kept. */
  upsert(chatId: number | bigint, title: string, addedById?: string) {
    return this.prisma.group.upsert({
      where: { chatId: BigInt(chatId) },
      update: { title: title.slice(0, 200), botPresent: true },
      create: { chatId: BigInt(chatId), title: title.slice(0, 200), addedById },
    });
  }

  markRemoved(chatId: number | bigint) {
    return this.prisma.group.updateMany({ where: { chatId: BigInt(chatId) }, data: { botPresent: false } });
  }

  /** A group upgraded to a supergroup gets a new chat id. */
  migrate(fromChatId: number | bigint, toChatId: number | bigint) {
    return this.prisma.group.updateMany({ where: { chatId: BigInt(fromChatId) }, data: { chatId: BigInt(toChatId) } });
  }

  touchMember(groupId: string, userId: string) {
    return this.prisma.groupMember.upsert({
      where: { groupId_userId: { groupId, userId } },
      update: { lastSeenAt: new Date() },
      create: { groupId, userId },
    });
  }

  updateSettings(groupId: string, data: Partial<GroupSettings>) {
    return this.prisma.group.update({ where: { id: groupId }, data });
  }

  // ---------------------------------------------------------------- admin panel
  async list() {
    const groups = await this.prisma.group.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { members: true, lessons: true } } },
      take: 500,
    });
    const open = await this.prisma.task.groupBy({ by: ['groupId'], where: { groupId: { in: groups.map(g => g.id) }, status: 'OPEN' }, _count: { _all: true } });
    const openBy = new Map(open.map(o => [o.groupId, o._count._all]));
    return groups.map(({ _count, chatId, ...g }) => ({
      ...g,
      chatId: chatId.toString(),
      members: _count.members,
      materials: _count.lessons,
      openTasks: openBy.get(g.id) ?? 0,
    }));
  }

  async setActive(id: string, isActive: boolean) {
    const group = await this.prisma.group.findUnique({ where: { id } });
    if (!group) throw new NotFoundException('Guruh topilmadi');
    const updated = await this.prisma.group.update({ where: { id }, data: { isActive } });
    return { ...updated, chatId: updated.chatId.toString() };
  }
}
