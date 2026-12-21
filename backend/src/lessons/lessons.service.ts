import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { LessonStatus, MediaType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlansService } from '../plans/plans.service';
import { ProcessingService } from '../ai/processing.service';
import { StorageService } from '../storage/storage.service';
import { execFile } from 'node:child_process';
import { writeFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
// ffmpeg-static is CommonJS (module.exports = path); without esModuleInterop a default import compiles to `undefined`.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ffmpegPath: string | null = require('ffmpeg-static');

@Injectable()
export class LessonsService {
  private readonly logger = new Logger(LessonsService.name);
  constructor(private prisma: PrismaService, private plans: PlansService, private processing: ProcessingService, private storage: StorageService) {}

  /** Fire-and-forget, but never an unhandled rejection (that would terminate the process). */
  private runProcessing(...args: Parameters<ProcessingService['processLesson']>) {
    this.processing.processLesson(...args).catch(err => this.logger.error(`Processing ${args[0]} crashed: ${err instanceof Error ? err.message : err}`));
  }

  private async getMediaDurationSeconds(buffer: Buffer, originalname: string): Promise<number | null> {
    if (!ffmpegPath) return null;
    const ext = originalname.includes('.') ? '.' + originalname.split('.').pop() : '.tmp';
    const tmpFile = join(tmpdir(), `probe-${randomUUID()}${ext}`);
    try {
      await writeFile(tmpFile, buffer);
      return await new Promise<number | null>((resolve) => {
        execFile(ffmpegPath as string, ['-i', tmpFile], (error, stdout, stderr) => {
          const output = (stderr || '') + (stdout || '');
          const match = output.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
          if (match) {
            const seconds = Math.round(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]));
            resolve(seconds);
          } else {
            resolve(null);
          }
        });
      });
    } catch {
      return null;
    } finally {
      await unlink(tmpFile).catch(() => {});
    }
  }

  async createTextLesson(userId: string, title: string, text: string, sourceUrl?: string, groupId?: string) {
    const kind = sourceUrl ? 'youtube' : 'media'; await this.plans.assertCapability(userId, kind, 1); await this.plans.consume(userId, kind, 1);
    const lesson = await this.prisma.lesson.create({ data: { userId, groupId, title, mediaType: sourceUrl ? MediaType.URL : MediaType.AUDIO, sourceUrl, rawTranscript: text, status: LessonStatus.PROCESSING } });
    this.runProcessing(lesson.id, text); return lesson;
  }
  /** `groupId` is set when the material was sent to the bot from a Telegram group. */
  async createUpload(userId: string, file: Express.Multer.File, groupId?: string) {
    const max = Number(process.env.MAX_FILE_SIZE_MB ?? 200) * 1024 * 1024;
    const directMax = Number(process.env.MAX_DIRECT_PROCESSING_MB ?? 25) * 1024 * 1024;
    if (file.size > max) throw new Error('Fayl hajmi ruxsat etilgan limitdan katta.');
    if (file.size > directMax) throw new Error('Navbatsiz ishlov uchun fayl juda katta. Iltimos, 25 MB dan kichik fayl yuboring.');

    const mediaType = this.processing.mediaTypeFor(file.mimetype);
    const durationSeconds = (mediaType === MediaType.AUDIO || mediaType === MediaType.VIDEO)
      ? await this.getMediaDurationSeconds(file.buffer, file.originalname)
      : null;
    const minutesToConsume = durationSeconds ? Math.max(1, Math.ceil(durationSeconds / 60)) : 1;

    await this.plans.assertCapability(userId, 'media', minutesToConsume);
    const stored = await this.storage.upload(userId, 'media', file);
    await this.plans.consume(userId, 'media', minutesToConsume);

    const lesson = await this.prisma.lesson.create({
      data: {
        userId,
        groupId,
        title: file.originalname,
        mediaType,
        mediaUrl: stored.url,
        mediaFileId: stored.fileId,
        mediaSize: stored.size,
        durationSeconds: durationSeconds ?? undefined,
        status: LessonStatus.PROCESSING,
      },
    });
    // The provider adapter receives binary transcription in production; explicit status prevents fake placeholder records.
    this.runProcessing(lesson.id, undefined, file.buffer, file.mimetype);
    return lesson;
  }
  async list(userId: string, page = 1) { const take = 20; const [items, total] = await this.prisma.$transaction([this.prisma.lesson.findMany({ where: { userId, status: { not: LessonStatus.DELETED } }, orderBy: { createdAt: 'desc' }, take, skip: (page - 1) * take }), this.prisma.lesson.count({ where: { userId, status: { not: LessonStatus.DELETED } } })]); return { items, total, page, pages: Math.ceil(total / take) }; }
  async getOwned(userId: string, id: string) { const lesson = await this.prisma.lesson.findFirst({ where: { id, userId, status: { not: LessonStatus.DELETED } } }); if (!lesson) throw new NotFoundException('Dars topilmadi'); return lesson; }
  async getForDelivery(id: string) { const lesson = await this.prisma.lesson.findFirst({ where: { id, status: { not: LessonStatus.DELETED } } }); if (!lesson) throw new NotFoundException('Dars topilmadi'); return lesson; }
  async remove(userId: string, id: string) { const lesson = await this.getOwned(userId, id); await this.storage.remove(lesson.mediaUrl ?? undefined, lesson.mediaFileId ?? undefined); return this.prisma.lesson.update({ where: { id }, data: { status: LessonStatus.DELETED } }); }
  async rate(userId: string, id: string, rating: number) { await this.getOwned(userId, id); return this.prisma.lesson.update({ where: { id }, data: { qualityRating: rating } }); }
}
