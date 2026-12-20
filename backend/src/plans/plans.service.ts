import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Plan } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Feature } from '../common/catalog';

/** Metered resources. Feature flags (doc types, exports, translate…) are checked with `hasFeature`. */
export type Metered = 'media' | 'youtube' | 'conversation' | 'document';
/** Kept for callers that pass a feature key or metered resource interchangeably. */
export type Capability = Metered | Feature;

export class FeatureLockedError extends ForbiddenException {
  constructor(readonly feature: string) {
    super(`FEATURE_LOCKED:${feature}`);
  }
}
export class LimitReachedError extends BadRequestException {
  constructor(readonly resource: Metered) {
    super(`LIMIT_REACHED:${resource}`);
  }
}

const METERED: Metered[] = ['media', 'youtube', 'conversation', 'document'];
const DEFAULT_PLAN_SLUG = 'FREE';

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  private period() {
    const d = new Date();
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  async activeSubscription(userId: string) {
    return this.prisma.subscription.findFirst({
      where: { userId, startsAt: { lte: new Date() }, plan: { isActive: true }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      include: { plan: true },
      orderBy: { startsAt: 'desc' },
    });
  }

  private async defaultPlan(): Promise<Plan> {
    const settings = await this.prisma.systemSettings.findUnique({ where: { id: 1 } });
    const slug = settings?.defaultPlanSlug || DEFAULT_PLAN_SLUG;
    return (
      (await this.prisma.plan.findUnique({ where: { slug } })) ??
      this.prisma.plan.findUniqueOrThrow({ where: { slug: DEFAULT_PLAN_SLUG } })
    );
  }

  async effectivePlan(userId: string): Promise<Plan> {
    const active = await this.activeSubscription(userId);
    return active?.plan ?? this.defaultPlan();
  }

  async getLimits(userId: string) {
    const [sub, user] = await Promise.all([
      this.activeSubscription(userId),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { extraFeatures: true } }),
    ]);
    const plan = sub?.plan ?? (await this.defaultPlan());
    return {
      plan,
      subscription: sub,
      features: new Set<string>([...plan.features, ...user.extraFeatures]),
      mediaMinutesLimit: plan.mediaMinutesLimit + (sub?.extraMediaMinutes ?? 0),
      youtubeLinksLimit: plan.youtubeLinksLimit + (sub?.extraYoutubeLinks ?? 0),
      conversationsLimit: plan.conversationsLimit + (sub?.extraConversations ?? 0),
      /** 0 or less = unlimited documents */
      documentsLimit: plan.documentsLimit,
    };
  }

  private usage(userId: string) {
    const period = this.period();
    return this.prisma.usageTracking.upsert({ where: { userId_period: { userId, period } }, update: {}, create: { userId, period } });
  }

  async dashboard(userId: string) {
    const [limits, usage] = await Promise.all([this.getLimits(userId), this.usage(userId)]);
    return {
      plan: { slug: limits.plan.slug, name: limits.plan.name, i18n: limits.plan.i18n, expiresAt: limits.subscription?.expiresAt ?? null },
      features: [...limits.features],
      usage: {
        mediaMinutes: [usage.mediaMinutes, limits.mediaMinutesLimit],
        youtubeLinks: [usage.youtubeLinks, limits.youtubeLinksLimit],
        conversations: [usage.conversations, limits.conversationsLimit],
        documents: [usage.documents, limits.documentsLimit],
      },
    };
  }

  async hasFeature(userId: string, feature: Feature | string) {
    const limits = await this.getLimits(userId);
    return limits.features.has(feature);
  }

  /**
   * Throws FeatureLockedError for a missing feature, LimitReachedError for an exhausted metered resource.
   */
  async assertCapability(userId: string, capability: Capability | string, amount = 1) {
    const [limits, usage] = await Promise.all([this.getLimits(userId), this.usage(userId)]);
    if (METERED.includes(capability as Metered)) {
      const pair: [number, number] =
        capability === 'media'
          ? [usage.mediaMinutes, limits.mediaMinutesLimit]
          : capability === 'youtube'
            ? [usage.youtubeLinks, limits.youtubeLinksLimit]
            : capability === 'conversation'
              ? [usage.conversations, limits.conversationsLimit]
              : [usage.documents, limits.documentsLimit <= 0 ? Number.POSITIVE_INFINITY : limits.documentsLimit];
      if (capability === 'conversation' && !limits.features.has('chat')) throw new FeatureLockedError('chat');
      if (pair[0] + amount > pair[1]) throw new LimitReachedError(capability as Metered);
    } else if (!limits.features.has(capability)) {
      throw new FeatureLockedError(capability);
    }
    return { plan: limits.plan, usage };
  }

  async consume(userId: string, resource: Metered, amount = 1) {
    const period = this.period();
    const field = resource === 'media' ? 'mediaMinutes' : resource === 'youtube' ? 'youtubeLinks' : resource === 'conversation' ? 'conversations' : 'documents';
    return this.prisma.usageTracking.upsert({
      where: { userId_period: { userId, period } },
      update: { [field]: { increment: amount } },
      create: { userId, period, [field]: amount },
    });
  }

  publicPlans() {
    return this.prisma.plan.findMany({ where: { isActive: true, isPublic: true }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] });
  }
}
