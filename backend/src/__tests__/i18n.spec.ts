import { describe, expect, it } from '@jest/globals';
import { DICTS, t } from '../bot/i18n';
import { LANGS } from '../common/catalog';

describe('bot i18n', () => {
  const uzKeys = Object.keys(DICTS.uz).sort();

  it.each(LANGS)('%s has exactly the same keys as uz', lang => {
    expect(Object.keys(DICTS[lang]).sort()).toEqual(uzKeys);
  });

  it('interpolates parameters', () => {
    expect(t('uz', 'start.welcome', { name: 'Ali', minutes: 15 })).toContain('Ali');
    expect(t('ru', 'start.welcome', { name: 'Ali', minutes: 15 })).toContain('15');
  });

  it('falls back to uz for an unknown language', () => {
    expect(t('xx' as never, 'cancelled')).toBe(DICTS.uz.cancelled);
  });
});
