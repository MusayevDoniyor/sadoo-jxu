import { describe, expect, it, jest } from '@jest/globals';
import { RenderedDoc } from '../ai/document-templates';
import { renderDocx, renderPdf, renderTxt } from '../exports/document-renderer';

const doc: RenderedDoc = {
  title: 'Xizmat majlisi bayonnomasi',
  sections: [
    { kind: 'kv', title: 'Umumiy ma’lumot', pairs: [['Joy', 'Yunusobod tumani IIB'], ['Bo‘sh', '']] },
    { kind: 'list', title: 'Kun tartibi', items: ['Jamoat tartibi to‘g‘risida axborot'] },
    { kind: 'text', title: 'Eshitildi', text: 'Birinchi xatboshi.\nИккинчи абзац кириллицада.' },
    { kind: 'table', title: 'Topshiriqlar', headers: ['№', 'Topshiriq', 'Mas’ul', 'Muddat'], rows: [['1', 'Profilaktik uchrashuv', 'Inspektor', '25.12.2026']] },
  ],
  signatures: ['Rais: ____________ A. Karimov'],
  tasks: [],
};
const free = { lang: 'uz' as const, date: '20.12.2026', hasWatermark: true };
const paid = { ...free, hasWatermark: false };

jest.setTimeout(60_000); // first PDF render loads and embeds the fonts

describe('document renderer', () => {
  it('renders a valid PDF and a DOCX (zip) for both plans', async () => {
    for (const meta of [free, paid]) {
      expect(renderPdf(doc, meta).subarray(0, 5).toString()).toBe('%PDF-');
      expect((await renderDocx(doc, meta)).subarray(0, 2).toString()).toBe('PK');
    }
  });

  it('adds the watermark and brand only on the free plan', async () => {
    // The free DOCX embeds the logo + watermark images; the paid one embeds none.
    const freeDocx = await renderDocx(doc, free);
    const paidDocx = await renderDocx(doc, paid);
    expect(freeDocx.includes(Buffer.from('word/media/'))).toBe(true);
    expect(paidDocx.includes(Buffer.from('word/media/'))).toBe(false);
    expect(renderPdf(doc, free).length).toBeGreaterThan(renderPdf(doc, paid).length);
    expect(renderTxt(doc, free).toString()).toContain('SADOO yordamida tayyorlandi');
    expect(renderTxt(doc, paid).toString()).not.toContain('yordamida tayyorlandi');
  });

  it('skips empty key-value pairs and keeps Cyrillic text intact', () => {
    const txt = renderTxt(doc, paid).toString();
    expect(txt).toContain('Joy: Yunusobod tumani IIB');
    expect(txt).not.toContain('Bo‘sh:');
    expect(txt).toContain('Иккинчи абзац кириллицада.');
  });
});
