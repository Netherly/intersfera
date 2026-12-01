// @ts-expect-error vitest запускает тест в Node, типы node в проект не подключены
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { fillLetterhead } from './letterhead';

describe('letterhead', () => {
  it('подставляет номер, адресата и текст в бланк', async () => {
    const bytes = readFileSync('public/office/letterhead.docx');
    const template = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const blob = await fillLetterhead(template, {
      number: 'ИСХ-2026-0099',
      date: '2026-12-01',
      party: 'ГЖИ',
      address: 'г. Краснодар',
      signer: 'Исполнительный директор',
      title: 'Ответ на запрос',
      body: 'Направляем запрошенные сведения.',
      parent: { number: 'ВХ-2026-0001', externalNumber: '01-12/145', externalDate: '2026-11-18', date: '2026-11-20' },
    });
    const zip = await JSZip.loadAsync(blob);
    const xml = await zip.file('word/document.xml')?.async('string');
    expect(xml).toContain('ИСХ-2026-0099');
    expect(xml).toContain('ГЖИ');
    expect(xml).toContain('Направляем запрошенные сведения.');
    expect(xml).toContain('Исполнительный директор');
  });
});