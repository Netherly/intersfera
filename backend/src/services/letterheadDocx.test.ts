import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { renderLetterhead } from './letterheadDocx.js';

describe('official letterhead', () => {
  it('подставляет номер и текст в бланк из комплекта', async () => {
    const buffer = await renderLetterhead({
      number: 'ИСХ-2026-0099',
      date: '2026-12-01',
      party: 'ГЖИ',
      address: 'г. Краснодар',
      signer: 'Исполнительный директор',
      title: 'Ответ на запрос',
      body: 'Направляем запрошенные сведения.',
      parent: { number: 'ВХ-2026-0001', externalNumber: '01-12/145', externalDate: '2026-11-18', date: '2026-11-20' },
    });
    const zip = await JSZip.loadAsync(buffer);
    const xml = await zip.file('word/document.xml')?.async('string');
    expect(xml).toContain('ИСХ-2026-0099');
    expect(xml).toContain('ГЖИ');
    expect(xml).toContain('Направляем запрошенные сведения.');
    expect(xml).toContain('Исполнительный директор');
  });
});
