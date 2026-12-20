import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeightRule,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopPosition,
  TabStopType,
  TextRun,
  VerticalAlign,
  VerticalPositionAlign,
  VerticalPositionRelativeFrom,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import { DISCLAIMER, DocSection, RenderedDoc } from '../ai/document-templates';
import { Lang } from '../common/catalog';
import { brandName } from '../common/brand';

/** `hasWatermark` = free plan: brand header, faint diagonal mark and a "prepared with" footer. Paid plans get a clean official document. */
export type RenderMeta = { lang: Lang; date: string; hasWatermark: boolean };

// ─────────────────────────────────────────────────────────── shared design tokens
const C = { brand: '2F6B3A', ink: '1F2933', muted: '6B7280', line: 'D0D5DD', soft: 'F2F6F3', zebra: 'F8FAF9', note: 'F4F5F7' };
const L: Record<Lang, { date: string; page: string; of: string; subtitle: string; freeFooter: (b: string) => string }> = {
  uz: { date: 'Sana', page: 'Sahifa', of: '/', subtitle: 'AI yordamida tayyorlangan hujjat loyihasi', freeFooter: b => `${b} bepul tarifi orqali tayyorlandi` },
  en: { date: 'Date', page: 'Page', of: '/', subtitle: 'AI-assisted document draft', freeFooter: b => `Prepared with the ${b} free plan` },
  ru: { date: 'Дата', page: 'Стр.', of: '/', subtitle: 'Проект документа, подготовленный с помощью ИИ', freeFooter: b => `Подготовлено в бесплатном тарифе ${b}` },
};
const botLink = () => {
  const bot = process.env.BOT_USERNAME?.replace(/^@/, '');
  return bot ? `t.me/${bot}` : '';
};
const freeFooter = (lang: Lang) => [L[lang].freeFooter(brandName()), botLink()].filter(Boolean).join('  ·  ');

/** "Rais: ________ Ism" → { label: 'Rais', name: 'Ism' } — signature lines from the templates. */
const isHint = (s: string) => s.startsWith('(');
function splitSignature(s: string) {
  const [before, ...after] = s.split(/_{3,}/);
  return { label: before.replace(/:\s*$/, '').trim(), name: after.join(' ').trim() };
}

// ─────────────────────────────────────────────────────────── assets (fonts, logo, watermark)
const ASSETS = [resolve(__dirname, '../../../assets'), resolve(__dirname, '../../assets'), resolve(process.cwd(), 'assets')].find(p => existsSync(p)) ?? resolve(process.cwd(), 'assets');
const cache = new Map<string, Buffer>();
const asset = (name: string) => {
  if (!cache.has(name)) cache.set(name, readFileSync(resolve(ASSETS, name)));
  return cache.get(name)!;
};

// ═══════════════════════════════════════════════════════════ DOCX
const BODY_FONT = 'Times New Roman';
const UI_FONT = 'Calibri';
const thin = (color = C.line) => ({ style: BorderStyle.SINGLE, size: 4, color });
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const shade = (fill: string) => ({ fill, type: ShadingType.CLEAR, color: 'auto' });

function docxCell(text: string, opts: { bold?: boolean; color?: string; fill?: string; width?: number; size?: number } = {}) {
  return new TableCell({
    width: opts.width ? { size: opts.width, type: WidthType.DXA } : undefined,
    shading: opts.fill ? shade(opts.fill) : undefined,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    children: (text || '—').split('\n').map(line => new Paragraph({ children: [new TextRun({ text: line, bold: opts.bold, color: opts.color ?? C.ink, size: opts.size ?? 21, font: BODY_FONT })] })),
  });
}

const CONTENT_DXA = 9638; // A4 width minus 2 cm margins on each side

let listInstance = 0;

function docxSection(s: DocSection): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [
    new Paragraph({
      keepNext: true,
      spacing: { before: 280, after: 120 },
      indent: { left: 170 }, // keeps the accent bar inside the page margin
      border: { left: { style: BorderStyle.SINGLE, size: 24, color: C.brand, space: 6 } },
      children: [new TextRun({ text: s.title.toUpperCase(), bold: true, color: C.brand, size: 21, font: UI_FONT, characterSpacing: 10 })],
    }),
  ];
  if (s.kind === 'text') {
    s.text
      .split('\n')
      .map(t => t.trim())
      .filter(Boolean)
      .forEach(line => out.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 100, line: 300 }, indent: { firstLine: 567 }, children: [new TextRun({ text: line, size: 24, color: C.ink })] })));
  } else if (s.kind === 'list') {
    const instance = ++listInstance; // each list restarts at 1
    s.items.forEach(item => out.push(new Paragraph({ numbering: { reference: 'num', level: 0, instance }, spacing: { after: 80, line: 288 }, children: [new TextRun({ text: item, size: 24, color: C.ink })] })));
  } else if (s.kind === 'kv') {
    const pairs = s.pairs.filter(p => p[1]);
    out.push(
      new Table({
        width: { size: CONTENT_DXA, type: WidthType.DXA },
        columnWidths: [3200, CONTENT_DXA - 3200],
        layout: TableLayoutType.FIXED,
        borders: { top: thin(), bottom: thin(), left: thin(), right: thin(), insideHorizontal: thin(), insideVertical: thin() },
        rows: pairs.map(([k, v]) => new TableRow({ cantSplit: true, children: [docxCell(k, { bold: true, fill: C.soft, width: 3200 }), docxCell(v, { width: CONTENT_DXA - 3200 })] })),
      }),
    );
  } else {
    const widths = columnWidths(s, CONTENT_DXA);
    out.push(
      new Table({
        width: { size: CONTENT_DXA, type: WidthType.DXA },
        columnWidths: widths,
        layout: TableLayoutType.FIXED,
        borders: { top: thin(), bottom: thin(), left: thin(), right: thin(), insideHorizontal: thin(), insideVertical: thin() },
        rows: [
          new TableRow({ tableHeader: true, cantSplit: true, children: s.headers.map((h, i) => docxCell(h, { bold: true, color: 'FFFFFF', fill: C.brand, width: widths[i], size: 20 })) }),
          ...s.rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => docxCell(c, { fill: ri % 2 ? C.zebra : undefined, width: widths[i] })) })),
        ],
      }),
    );
  }
  return out;
}

/** Proportional column widths; a "№" column stays narrow. */
function columnWidths(s: Extract<DocSection, { kind: 'table' }>, total: number): number[] {
  const weight = s.headers.map((h, i) => {
    if (h.trim() === '№' || h.trim() === '#') return 0;
    const cells = [h, ...s.rows.map(r => r[i] ?? '')];
    const longest = Math.max(...cells.map(c => c.length));
    // Never narrower than the longest unbreakable word (dates, names), never wider than a long sentence.
    const longestWord = Math.max(...cells.flatMap(c => c.split(/\s+/).map(w => w.length)));
    return Math.max(longestWord + 3, Math.min(45, longest));
  });
  const narrow = Math.round(total * 0.07);
  const rest = total - narrow * weight.filter(w => w === 0).length;
  const sum = weight.reduce((a, b) => a + b, 0) || 1;
  return weight.map(w => (w === 0 ? narrow : Math.round((rest * w) / sum)));
}

function docxSignatures(signatures: string[]): (Paragraph | Table)[] {
  if (!signatures.length) return [];
  const rows = signatures.map(splitSignature).map(
    sig =>
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({ width: { size: 3000, type: WidthType.DXA }, borders: { top: none, bottom: none, left: none, right: none }, verticalAlign: VerticalAlign.BOTTOM, children: [new Paragraph({ children: [new TextRun({ text: sig.label, bold: true, size: 23 })] })] }),
          new TableCell({
            width: { size: 3400, type: WidthType.DXA },
            borders: { top: none, left: none, right: none, bottom: thin('8A8F98') },
            verticalAlign: VerticalAlign.BOTTOM,
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: ' ', size: 23 })] })],
          }),
          new TableCell({
            width: { size: CONTENT_DXA - 6400, type: WidthType.DXA },
            borders: { top: none, bottom: none, left: none, right: none },
            verticalAlign: VerticalAlign.BOTTOM,
            margins: { left: 160 },
            children: [new Paragraph({ children: [new TextRun({ text: sig.name, italics: isHint(sig.name), color: isHint(sig.name) ? C.muted : C.ink, size: isHint(sig.name) ? 18 : 22 })] })],
          }),
        ],
      }),
  );
  return [
    new Paragraph({ spacing: { before: 480 }, children: [] }),
    new Table({ width: { size: CONTENT_DXA, type: WidthType.DXA }, columnWidths: [3000, 3400, CONTENT_DXA - 6400], borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none }, rows: rows.flatMap((r, i) => (i ? [spacerRow(), r] : [r])) }),
  ];
}
const spacerRow = () => new TableRow({ height: { value: 360, rule: HeightRule.ATLEAST }, children: [0, 1, 2].map(() => new TableCell({ borders: { top: none, bottom: none, left: none, right: none }, children: [new Paragraph({ children: [] })] })) });

export async function renderDocx(doc: RenderedDoc, meta: RenderMeta): Promise<Buffer> {
  const t = L[meta.lang];
  const children: (Paragraph | Table)[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new TextRun({ text: doc.title.toUpperCase(), bold: true, size: 30, color: C.ink, characterSpacing: 20 })] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: C.brand, space: 8 } },
      children: [new TextRun({ text: `${t.date}: ${meta.date}`, size: 21, color: C.muted, font: UI_FONT })],
    }),
  ];
  for (const s of doc.sections) children.push(...docxSection(s));
  children.push(...docxSignatures(doc.signatures));
  children.push(
    new Paragraph({ spacing: { before: 480 }, children: [] }),
    new Paragraph({
      shading: shade(C.note),
      indent: { left: 150 },
      border: { left: { style: BorderStyle.SINGLE, size: 18, color: 'B0B5BD', space: 6 } },
      spacing: { before: 60, after: 60 },
      children: [new TextRun({ text: DISCLAIMER[meta.lang], italics: true, size: 18, color: C.muted, font: UI_FONT })],
    }),
  );

  const pageNo = new TextRun({ children: [`${t.page} `, PageNumber.CURRENT, ` ${t.of} `, PageNumber.TOTAL_PAGES], size: 17, color: C.muted, font: UI_FONT });
  const header = meta.hasWatermark
    ? new Header({
        children: [
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C.brand, space: 6 } },
            children: [
              new ImageRun({ type: 'png', data: asset('logo-mark.png'), transformation: { width: 22, height: 22 } }),
              new TextRun({ text: `  ${brandName()}`, bold: true, color: C.brand, size: 22, font: UI_FONT }),
              new TextRun({ text: `   ${t.subtitle}`, color: C.muted, size: 16, font: UI_FONT }),
              new TextRun({ text: `\t${meta.date}`, color: C.muted, size: 16, font: UI_FONT }),
            ],
          }),
          // Faint diagonal mark behind the text on every page.
          new Paragraph({
            children: [
              new ImageRun({
                type: 'png',
                data: asset('watermark.png'),
                transformation: { width: 520, height: 520 },
                floating: {
                  horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, align: HorizontalPositionAlign.CENTER },
                  verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, align: VerticalPositionAlign.CENTER },
                  behindDocument: true,
                  allowOverlap: true,
                },
              }),
            ],
          }),
        ],
      })
    : new Header({ children: [new Paragraph({ children: [] })] });
  const footer = new Footer({
    children: [
      meta.hasWatermark
        ? new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }], children: [new TextRun({ text: freeFooter(meta.lang), size: 16, color: '9AA0A6', font: UI_FONT }), new TextRun({ text: '\t', size: 16 }), pageNo] })
        : new Paragraph({ alignment: AlignmentType.CENTER, children: [pageNo] }),
    ],
  });

  return Packer.toBuffer(
    new Document({
      creator: meta.hasWatermark ? brandName() : '',
      title: doc.title,
      styles: { default: { document: { run: { font: BODY_FONT, size: 24, color: C.ink } } } },
      numbering: { config: [{ reference: 'num', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 567, hanging: 340 } }, run: { bold: true, color: C.brand } } }] }] },
      sections: [{ properties: { page: { margin: { top: 1247, bottom: 1134, left: 1134, right: 1134, header: 567, footer: 454 } } }, headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

// ═══════════════════════════════════════════════════════════ PDF
const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
/** Characters Noto Serif does not carry are normalised; everything Uzbek/Russian/English renders natively. */
const clean = (s: string) => (s || '').replace(/[\u00A0\u2000-\u200A\u202F]/g, ' ').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[▫•]/g, '–');

export function renderPdf(doc: RenderedDoc, meta: RenderMeta): Buffer {
  const t = L[meta.lang];
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  pdf.addFileToVFS('NotoSerif-Regular.ttf', asset('fonts/NotoSerif-Regular.ttf').toString('base64'));
  pdf.addFileToVFS('NotoSerif-Bold.ttf', asset('fonts/NotoSerif-Bold.ttf').toString('base64'));
  pdf.addFont('NotoSerif-Regular.ttf', 'Serif', 'normal');
  pdf.addFont('NotoSerif-Bold.ttf', 'Serif', 'bold');
  pdf.setProperties({ title: doc.title, creator: meta.hasWatermark ? brandName() : '' });

  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const M = 20;
  const maxW = W - 2 * M;
  const TOP = meta.hasWatermark ? 30 : 22;
  const BOTTOM = H - 20;
  let y = TOP;

  const font = (size: number, bold = false, color = C.ink) => {
    pdf.setFont('Serif', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(...rgb(color));
  };
  const lh = (size: number) => size * 0.42; // mm per line at ~1.2 leading
  const watermark = () => {
    if (!meta.hasWatermark) return;
    const S = 150;
    pdf.addImage(asset('watermark.png'), 'PNG', (W - S) / 2, (H - S) / 2, S, S, 'wm', 'FAST');
  };
  const newPage = () => {
    pdf.addPage();
    y = TOP;
    watermark();
  };
  const ensure = (h: number) => {
    if (y + h > BOTTOM) newPage();
  };
  const paragraph = (text: string, size = 11, opts: { bold?: boolean; color?: string; indent?: number; firstLine?: number; align?: 'left' | 'center' | 'justify'; after?: number } = {}) => {
    font(size, opts.bold, opts.color);
    const indent = opts.indent ?? 0;
    const width = maxW - indent;
    const lines: string[] = pdf.splitTextToSize(clean(text), width - (opts.firstLine ?? 0));
    lines.forEach((line, i) => {
      ensure(lh(size));
      y += lh(size);
      const x = opts.align === 'center' ? W / 2 : M + indent + (i === 0 ? (opts.firstLine ?? 0) : 0);
      const last = i === lines.length - 1;
      pdf.text(line, x, y, { align: opts.align === 'center' ? 'center' : opts.align === 'justify' && !last ? 'justify' : 'left', maxWidth: opts.align === 'justify' && !last ? width - (i === 0 ? (opts.firstLine ?? 0) : 0) : undefined });
      y += size * 0.08;
    });
    y += opts.after ?? 1.5;
  };

  const heading = (title: string) => {
    ensure(16);
    y += 5;
    pdf.setFillColor(...rgb(C.brand));
    pdf.rect(M, y, 1.2, 5.2, 'F');
    font(10.5, true, C.brand);
    pdf.setCharSpace(0.25);
    pdf.text(clean(title).toUpperCase(), M + 4, y + 4);
    pdf.setCharSpace(0);
    y += 8.5;
  };

  /** Generic grid: wraps every cell, keeps rows whole, repeats the header row after a page break. */
  const grid = (rows: string[][], widths: number[], opts: { header?: string[]; labelCol?: boolean }) => {
    const pad = 2.2;
    const size = 9.5;
    const drawRow = (cells: string[], kind: 'head' | 'body', zebra: boolean) => {
      font(size, kind === 'head' || (opts.labelCol ?? false), kind === 'head' ? 'FFFFFF' : C.ink);
      const wrapped = cells.map((c, i) => {
        font(size, kind === 'head' || (!!opts.labelCol && i === 0), kind === 'head' ? 'FFFFFF' : C.ink);
        return pdf.splitTextToSize(clean(c || '—'), widths[i] - 2 * pad) as string[];
      });
      const h = Math.max(...wrapped.map(w => w.length)) * lh(size) + 2 * pad;
      if (y + h > BOTTOM) {
        newPage();
        if (kind === 'body' && opts.header) drawRow(opts.header, 'head', false);
      }
      let x = M;
      wrapped.forEach((lines, i) => {
        const fill = kind === 'head' ? C.brand : opts.labelCol && i === 0 ? C.soft : zebra ? C.zebra : null;
        if (fill) {
          pdf.setFillColor(...rgb(fill));
          pdf.rect(x, y, widths[i], h, 'F');
        }
        pdf.setDrawColor(...rgb(C.line));
        pdf.setLineWidth(0.2);
        pdf.rect(x, y, widths[i], h, 'S');
        font(size, kind === 'head' || (!!opts.labelCol && i === 0), kind === 'head' ? 'FFFFFF' : C.ink);
        lines.forEach((line, li) => pdf.text(line, x + pad, y + pad + lh(size) * (li + 1) - 0.8));
        x += widths[i];
      });
      y += h;
    };
    if (opts.header) {
      ensure(18);
      drawRow(opts.header, 'head', false);
    }
    rows.forEach((r, i) => drawRow(r, 'body', !opts.labelCol && i % 2 === 1));
    y += 2;
  };

  // First page
  watermark();
  y = TOP;
  paragraph(doc.title.toUpperCase(), 15, { bold: true, align: 'center', after: 1 });
  paragraph(`${t.date}: ${meta.date}`, 9.5, { color: C.muted, align: 'center', after: 2 });
  pdf.setDrawColor(...rgb(C.brand));
  pdf.setLineWidth(0.6);
  pdf.line(W / 2 - 20, y, W / 2 + 20, y);
  y += 4;

  for (const s of doc.sections) {
    heading(s.title);
    if (s.kind === 'text') {
      s.text
        .split('\n')
        .map(x => x.trim())
        .filter(Boolean)
        .forEach(line => paragraph(line, 11, { firstLine: 8, align: 'justify', after: 1.8 }));
    } else if (s.kind === 'list') {
      s.items.forEach((item, i) => {
        font(11, true, C.brand);
        ensure(lh(11));
        pdf.text(`${i + 1}.`, M + 1, y + lh(11));
        paragraph(item, 11, { indent: 8, after: 1.2 });
      });
    } else if (s.kind === 'kv') {
      grid(
        s.pairs.filter(p => p[1]),
        [55, maxW - 55],
        { labelCol: true },
      );
    } else {
      const widths = columnWidths(s, 1000).map(w => (w / 1000) * maxW);
      grid(s.rows, widths, { header: s.headers });
    }
  }

  // Signatures
  if (doc.signatures.length) {
    ensure(14 * doc.signatures.length + 8);
    y += 10;
    for (const sig of doc.signatures.map(splitSignature)) {
      font(11, true);
      pdf.text(clean(sig.label), M, y);
      pdf.setDrawColor(...rgb('8A8F98'));
      pdf.setLineWidth(0.3);
      pdf.line(M + 52, y + 0.8, M + 110, y + 0.8);
      font(isHint(sig.name) ? 8.5 : 10, false, isHint(sig.name) ? C.muted : C.ink);
      pdf.text(clean(sig.name), M + 114, y);
      y += 12;
    }
  }

  // Disclaimer note
  font(8.5, false, C.muted);
  const note: string[] = pdf.splitTextToSize(clean(DISCLAIMER[meta.lang]), maxW - 8);
  const noteH = note.length * lh(8.5) + 5;
  ensure(noteH + 8);
  y += 8;
  pdf.setFillColor(...rgb(C.note));
  pdf.rect(M, y, maxW, noteH, 'F');
  pdf.setFillColor(...rgb('B0B5BD'));
  pdf.rect(M, y, 0.9, noteH, 'F');
  note.forEach((line, i) => pdf.text(line, M + 4, y + 2.5 + lh(8.5) * (i + 1) - 0.6));

  // Header + footer on every page (needs the final page count)
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    if (meta.hasWatermark) {
      pdf.addImage(asset('logo-mark.png'), 'PNG', M, 10, 7, 7, 'logo', 'FAST');
      font(11, true, C.brand);
      pdf.text(brandName(), M + 9, 15.2);
      font(7.5, false, C.muted);
      pdf.text(clean(t.subtitle), M + 9 + pdf.getTextWidth(brandName()) * (11 / 7.5) + 3, 15.2);
      pdf.text(meta.date, W - M, 15.2, { align: 'right' });
      pdf.setDrawColor(...rgb(C.brand));
      pdf.setLineWidth(0.4);
      pdf.line(M, 19, W - M, 19);
    }
    font(8, false, '9AA0A6');
    const pageLabel = `${t.page} ${p} ${t.of} ${pages}`;
    if (meta.hasWatermark) {
      pdf.text(clean(freeFooter(meta.lang)), M, H - 10);
      pdf.text(pageLabel, W - M, H - 10, { align: 'right' });
    } else {
      pdf.text(pageLabel, W / 2, H - 10, { align: 'center' });
    }
  }
  return Buffer.from(pdf.output('arraybuffer'));
}

// ═══════════════════════════════════════════════════════════ TXT
export function renderTxt(doc: RenderedDoc, meta: RenderMeta): Buffer {
  const t = L[meta.lang];
  const out: string[] = [doc.title.toUpperCase(), `${t.date}: ${meta.date}`, ''];
  for (const s of doc.sections) {
    out.push(s.title.toUpperCase(), '-'.repeat(Math.min(60, s.title.length)));
    if (s.kind === 'text') out.push(s.text);
    else if (s.kind === 'list') s.items.forEach((it, i) => out.push(`${i + 1}. ${it}`));
    else if (s.kind === 'kv') s.pairs.filter(p => p[1]).forEach(([k, v]) => out.push(`${k}: ${v}`));
    else {
      out.push(s.headers.join(' | '));
      s.rows.forEach(r => out.push(r.join(' | ')));
    }
    out.push('');
  }
  out.push(...doc.signatures, '', DISCLAIMER[meta.lang]);
  if (meta.hasWatermark) out.push('', `— ${freeFooter(meta.lang)}`);
  return Buffer.from(out.join('\n'), 'utf8');
}
