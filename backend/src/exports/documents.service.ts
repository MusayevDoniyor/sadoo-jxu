import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LessonsService } from '../lessons/lessons.service';
import { PlansService } from '../plans/plans.service';
import { AiService } from '../ai/ai.service';
import { TasksService } from '../tasks/tasks.service';
import { DOCUMENT_TEMPLATES, RenderedDoc } from '../ai/document-templates';
import { DocType, Lang, normalizeLang } from '../common/catalog';

export type StoredDocument = { type: DocType; lang: Lang; data: unknown; createdAt: string };

export class NotApplicableError extends BadRequestException {
  constructor(readonly docType: DocType) {
    super(`NOT_APPLICABLE:${docType}`);
  }
}

@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    private lessons: LessonsService,
    private plans: PlansService,
    private ai: AiService,
    private tasks: TasksService,
  ) {}

  private sourceText(lesson: { rawTranscript: string | null; analysis: Prisma.JsonValue }) {
    const a = (lesson.analysis ?? {}) as { transcript?: string; translation?: string };
    const parts = [a.transcript || lesson.rawTranscript || ''];
    if (a.translation) parts.push(`\n[Translation]\n${a.translation}`);
    return parts.join('\n').trim();
  }

  /** Generates (or regenerates) a document of the given type for one of the user's materials. */
  async generate(userId: string, lessonId: string, type: DocType) {
    const template = DOCUMENT_TEMPLATES[type];
    if (!template) throw new BadRequestException('Unknown document type');
    const [lesson, user] = await Promise.all([
      this.lessons.getOwned(userId, lessonId),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    ]);
    if (lesson.status !== 'COMPLETED') throw new BadRequestException('Material is not processed yet');
    const source = this.sourceText(lesson);
    if (source.length < 10) throw new BadRequestException('EMPTY_SOURCE');

    await this.plans.assertCapability(userId, `doc:${type}`);
    await this.plans.assertCapability(userId, 'document');
    const plan = await this.plans.effectivePlan(userId);

    const lang = normalizeLang(user.language);
    const author = [user.position, user.unit, user.fullName].filter(Boolean).join(', ') || undefined;
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
    const { applicable, data } = await this.ai.generateDocument(type, source, lang, { today, author }, plan.aiModel);
    // Nothing saved and no quota used when the material does not fit this document type.
    if (!applicable || template.render(data, lang).sections.length === 0) throw new NotApplicableError(type);

    const stored: StoredDocument = { type, lang, data, createdAt: new Date().toISOString() };
    const analysis = { ...((lesson.analysis as Record<string, unknown>) ?? {}) };
    analysis.documents = { ...((analysis.documents as Record<string, unknown>) ?? {}), [type]: stored };
    await this.prisma.lesson.update({ where: { id: lessonId }, data: { analysis: analysis as Prisma.InputJsonValue } });
    await this.plans.consume(userId, 'document', 1);

    const rendered = template.render(data, lang);
    let tasksCreated = 0;
    if (rendered.tasks.length && (await this.plans.hasFeature(userId, 'tasks'))) {
      tasksCreated = await this.tasks.replaceFromDocument(userId, lessonId, rendered.tasks);
    }
    await this.prisma.activityLog.create({ data: { action: 'DOCUMENT_GENERATED', entity: 'LESSON', entityId: lessonId, details: { type, userId, tasksCreated } } }).catch(() => null);
    return { template, rendered, lang, tasksCreated };
  }

  /** Loads a previously generated document and renders it (no AI call). */
  async load(userId: string, lessonId: string, type: DocType): Promise<{ rendered: RenderedDoc; lang: Lang; createdAt: string; title: string } | null> {
    const lesson = await this.lessons.getOwned(userId, lessonId);
    const stored = ((lesson.analysis as Record<string, any>)?.documents ?? {})[type] as StoredDocument | undefined;
    const template = DOCUMENT_TEMPLATES[type];
    if (!stored || !template) return null;
    const data = template.schema.parse(stored.data);
    return { rendered: template.render(data, stored.lang), lang: stored.lang, createdAt: stored.createdAt, title: lesson.title };
  }
}
