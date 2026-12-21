import { Injectable, Logger } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { LessonStatus, MediaType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlansService } from '../plans/plans.service';
import { AiService } from './ai.service';
import { TaskGateway } from '../realtime/task.gateway';
import { ReferralService } from '../referrals/referral.service';

@Injectable()
export class ProcessingService {
  private readonly logger = new Logger(ProcessingService.name);

  constructor(
    private prisma: PrismaService,
    private plans: PlansService,
    private ai: AiService,
    private gateway: TaskGateway,
    private referrals: ReferralService,
  ) {}

  async processLesson(lessonId: string, transcript?: string, binary?: Buffer, mimeType?: string) {
    const lesson = await this.prisma.lesson
      .findUnique({
        where: { id: lessonId },
        include: { user: true },
      })
      .catch(() => null);
    if (!lesson) {
      // Still report the failure: the bot stops its progress message and tells the user.
      this.logger.error(`Lesson ${lessonId} could not be loaded for processing`);
      this.gateway.failed('', lessonId, 'Lesson not found');
      return;
    }

    try {
      this.gateway.progress(lesson.userId, lessonId, 'processing');
      const plan = await this.plans.effectivePlan(lesson.userId);
      const source = binary ?? (await this.readStoredMedia(lesson.mediaUrl));

      let rawTranscript = transcript ?? lesson.rawTranscript;
      let analysis: any = null;

      // Agar audio/fayl buffer mavjud bo'lsa - tezkor 1 bosqichli transkripsiya + analiz
      if (source && !rawTranscript) {
        const mime = mimeType ?? this.mimeFor(lesson.mediaType);
        const result = await this.ai.extractAndAnalyze(source, mime, lesson.user.language, plan.aiModel);
        rawTranscript = result.transcript;
        analysis = result.analysis;
      } else {
        // Agar faqat matn berilgan bo'lsa
        rawTranscript = rawTranscript || 'Media transkripsiyasi olinmadi.';
        analysis = await this.ai.analyze(rawTranscript, lesson.user.language, plan.aiModel);
      }

      await this.prisma.lesson.update({
        where: { id: lessonId },
        data: {
          status: LessonStatus.COMPLETED,
          rawTranscript,
          analysis,
          difficulty: analysis.complexity,
          tags: analysis.tags,
          modelVersion: plan.aiModel,
          promptVersion: 'fast-v2',
        },
      });

      await this.referrals.rewardIfActivated(lesson.userId);
      this.gateway.completed(lesson.userId, lessonId);
      this.logger.log(`Lesson ${lessonId} completed in fast-mode`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Processing failed';
      this.logger.error(`Lesson ${lessonId} processing failed: ${errorMsg}`);
      await this.prisma.lesson.update({
        where: { id: lessonId },
        data: { status: LessonStatus.FAILED, errorMessage: errorMsg },
      }).catch(() => null);
      this.gateway.failed(lesson.userId, lessonId, errorMsg);
    }
  }

  private async readStoredMedia(url: string | null) {
    if (!url) return undefined;
    if (/^https?:\/\//.test(url)) {
      const response = await fetch(url);
      return response.ok ? Buffer.from(await response.arrayBuffer()) : undefined;
    }
    return readFile(url).catch(() => undefined);
  }

  private mimeFor(type: MediaType) {
    return type === MediaType.IMAGE
      ? 'image/jpeg'
      : type === MediaType.PDF
      ? 'application/pdf'
      : type === MediaType.VIDEO
      ? 'video/mp4'
      : 'audio/ogg';
  }

  mediaTypeFor(mime = ''): MediaType {
    if (mime.startsWith('image/')) return MediaType.IMAGE;
    if (mime === 'application/pdf') return MediaType.PDF;
    if (mime.startsWith('video/')) return MediaType.VIDEO;
    if (mime.startsWith('audio/')) return MediaType.AUDIO;
    return MediaType.URL;
  }
}
