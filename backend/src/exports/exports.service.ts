import { Injectable, NotFoundException } from '@nestjs/common';
import { LessonsService } from '../lessons/lessons.service';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { renderDocx, renderPdf, renderTxt, RenderMeta } from './document-renderer';
import { DocSection, DOCUMENT_TEMPLATES, RenderedDoc } from '../ai/document-templates';
import { DocType, Lang, normalizeLang } from '../common/catalog';
import { brandName } from '../common/brand';

type Format = 'PDF' | 'DOCX' | 'TXT';

const H: Record<Lang, Record<'summary' | 'points' | 'actions' | 'translation' | 'transcript' | 'source', string>> = {
  uz: { summary: 'Qisqa mazmun', points: 'Asosiy fikrlar', actions: 'Vazifalar', translation: 'Tarjima', transcript: 'To‘liq matn', source: 'Manba' },
  en: { summary: 'Summary', points: 'Key points', actions: 'Action items', translation: 'Translation', transcript: 'Full text', source: 'Source' },
  ru: { summary: 'Краткое содержание', points: 'Основные мысли', actions: 'Задачи', translation: 'Перевод', transcript: 'Полный текст', source: 'Источник' },
};

@Injectable()
export class ExportsService {
  constructor(
    private lessons: LessonsService,
    private plans: PlansService,
    private documents: DocumentsService,
    private prisma: PrismaService,
  ) {}

  private async render(doc: RenderedDoc, meta: RenderMeta, base: string, format: Format) {
    const safe = base.replace(/[<>:"/\\|?*\s]+/g, '_').slice(0, 80);
    if (format === 'DOCX') return { content: await renderDocx(doc, meta), filename: `${safe}.docx`, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    if (format === 'PDF') return { content: renderPdf(doc, meta), filename: `${safe}.pdf`, mime: 'application/pdf' };
    return { content: renderTxt(doc, meta), filename: `${safe}.txt`, mime: 'text/plain; charset=utf-8' };
  }

  private dateOf(d: Date | string) {
    return new Date(d).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' });
  }

  /** Export a generated official document (meeting minutes, appeal card, …). */
  async exportDocument(userId: string, lessonId: string, type: DocType, format: Format) {
    const { plan } = await this.plans.assertCapability(userId, `export:${format}`);
    const loaded = await this.documents.load(userId, lessonId, type);
    if (!loaded) throw new NotFoundException('DOCUMENT_NOT_FOUND');
    const meta = { lang: loaded.lang, date: this.dateOf(loaded.createdAt), hasWatermark: plan.hasWatermark };
    return this.render(loaded.rendered, meta, `${brandName()}_${DOCUMENT_TEMPLATES[type].name.en}_${meta.date}`, format);
  }

  /** Export the material itself: summary, key points, action items, translation and full transcript — in the user's language. */
  async generate(userId: string, lessonId: string, format: Format) {
    const [lesson, { plan }, user] = await Promise.all([
      this.lessons.getOwned(userId, lessonId),
      this.plans.assertCapability(userId, `export:${format}`),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { language: true } }),
    ]);
    const lang = normalizeLang(user.language);
    const h = H[lang];
    const a = (lesson.analysis ?? {}) as { transcript?: string; translation?: string; languageName?: string; executiveSummary?: string; keyPoints?: string[]; actionItems?: string[] };
    const transcript = a.transcript || lesson.rawTranscript || '';
    const title = (lesson.title || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' ').trim() || h.summary;

    const sections: DocSection[] = [
      { kind: 'text' as const, title: h.summary, text: a.executiveSummary ?? '' },
      { kind: 'list' as const, title: h.points, items: a.keyPoints ?? [] },
      { kind: 'list' as const, title: h.actions, items: a.actionItems ?? [] },
      { kind: 'text' as const, title: h.translation, text: a.translation ?? '' },
      { kind: 'text' as const, title: a.languageName ? `${h.transcript} (${a.languageName})` : h.transcript, text: transcript },
    ].filter(s => (s.kind === 'text' ? s.text.trim() : s.items.length));

    const meta = { lang, date: this.dateOf(lesson.createdAt), hasWatermark: plan.hasWatermark };
    return this.render({ title, sections, signatures: [], tasks: [] }, meta, `${brandName()}_${title}`, format);
  }
}
