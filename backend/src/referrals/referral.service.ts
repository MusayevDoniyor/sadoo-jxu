import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
/** Rewards are earned only after an invitee produces a real lesson, preventing registration farming. */
@Injectable() export class ReferralService {
  constructor(private prisma: PrismaService) {}
  async rewardIfActivated(inviteeId: string) {
    const invitee = await this.prisma.user.findUnique({ where: { id: inviteeId }, select: { referredById: true } });
    if (!invitee?.referredById) return;

    const already = await this.prisma.referralReward.findFirst({ where: { inviteeId } });
    if (already) return;

    const allActive = await this.prisma.user.findMany({
      where: { referredById: invitee.referredById, lessons: { some: { status: 'COMPLETED' } } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    const rewarded = await this.prisma.referralReward.findMany({
      where: { referrerId: invitee.referredById },
      select: { inviteeId: true },
    });
    const rewardedIds = new Set(rewarded.map(r => r.inviteeId));
    const unrewardedActive = allActive.filter(u => !rewardedIds.has(u.id));

    if (unrewardedActive.length >= 2) {
      const pair = unrewardedActive.slice(0, 2);
      const settings = await this.prisma.systemSettings.findUniqueOrThrow({ where: { id: 1 } });
      const amount = settings.referralBonusAmount;

      await this.prisma.$transaction([
        this.prisma.referralReward.create({ data: { referrerId: invitee.referredById, inviteeId: pair[0].id, amount: 0 } }),
        this.prisma.referralReward.create({ data: { referrerId: invitee.referredById, inviteeId: pair[1].id, amount } }),
        this.prisma.user.update({ where: { id: invitee.referredById }, data: { balance: { increment: amount } } }),
        this.prisma.transaction.create({ data: { userId: invitee.referredById, amount, type: 'REFERRAL', note: '2 faol taklif uchun bonus' } }),
      ]);
    }
  }
}
