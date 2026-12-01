import fs from 'node:fs';
import path from 'node:path';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import JSZip from 'jszip';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export interface LetterParent {
  number: string;
  externalNumber: string;
  externalDate: string;
  date: string;
}

export interface LetterFields {
  number: string;
  date: string;
  party: string;
  address: string;
  signer: string;
  title: string;
  body: string;
  parent?: LetterParent;
}

function xmlText(value: string): string {
  return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ruDate(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : iso;
}

function paragraph(text: string, options: { align?: string; indent?: number; left?: number; bold?: boolean; size?: number; before?: number; after?: number } = {}) {
  const align = options.align ?? 'both';
  const indent = options.indent ?? 0;
  const left = options.left ?? 0;
  const size = options.size ?? 24;
  const before = options.before ?? 0;
  const after = options.after ?? 100;
  return `<w:p><w:pPr><w:jc w:val="${align}"/><w:ind w:left="${left}" w:right="0" w:firstLine="${indent}"/><w:spacing w:before="${before}" w:after="${after}" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="${size}"/>${options.bold ? '<w:b/>' : ''}</w:rPr><w:t xml:space="preserve">${xmlText(text)}</w:t></w:r></w:p>`;
}

export function letterheadPath(): string {
  return path.resolve(process.cwd(), 'assets/ZHIS-letterhead-original.docx');
}

export async function renderLetterhead(fields: LetterFields): Promise<Buffer> {
  const text = fields.body.trim();
  if (!text || text.length > 50000) throw new Error('Укажите текст ответа (до 50 000 символов)');
  const template = fs.readFileSync(letterheadPath());
  const zip = await JSZip.loadAsync(template);
  const part = zip.file('word/document.xml');
  if (!part) throw new Error('В бланке нет документа Word');
  const raw = await part.async('string');
  const xml = new DOMParser().parseFromString(raw, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('Не удалось прочитать бланк');
  const body = xml.getElementsByTagNameNS(W, 'body')[0];
  if (!body) throw new Error('В бланке нет текста');
  const children = [...body.childNodes].filter((node) => node.nodeType === 1);
  const section = children.find((node) => node.localName === 'sectPr')?.cloneNode(true);
  const prefix = children.slice(0, 7).map((node) => node.cloneNode(true));
  while (body.firstChild) body.removeChild(body.firstChild);
  prefix.forEach((node) => body.appendChild(node));

  function append(fragment: string) {
    const wrapped = new DOMParser().parseFromString(`<w:body xmlns:w="${W}">${fragment}</w:body>`, 'application/xml');
    if (!wrapped.documentElement || wrapped.getElementsByTagName('parsererror').length) throw new Error('Не удалось сформировать текст Word');
    const nodes = [...wrapped.documentElement.childNodes].filter((node) => node.nodeType === 1);
    for (const element of nodes) body.appendChild(xml.importNode(element, true));
  }

  append(paragraph(`От ${ruDate(fields.date)} № ${fields.number}`, { align: 'left', size: 21, after: 0 }));
  if (fields.parent) {
    append(paragraph(`На № ${fields.parent.externalNumber || fields.parent.number} от ${ruDate(fields.parent.externalDate || fields.parent.date)}`, { align: 'left', size: 21, after: 0 }));
  }
  append(paragraph(fields.party, { align: 'left', left: 4500, before: 140, after: 0 }));
  append(paragraph(fields.address, { align: 'left', left: 4500, after: 140 }));
  if (fields.title) append(paragraph(fields.title, { align: 'center', bold: true, before: 100, after: 180 }));
  append('<w:p><w:bookmarkStart w:id="65001" w:name="ZHIS_LETTER_BODY"/></w:p>');
  for (const line of text.split(/\r?\n/)) append(paragraph(line, { indent: line.trim() ? 709 : 0, after: 100 }));
  append('<w:p><w:bookmarkEnd w:id="65001"/></w:p>');
  append(paragraph(`${fields.signer}     __________________`, { align: 'left', before: 200, after: 100 }));
  if (section) body.appendChild(section);
  zip.file('word/document.xml', new XMLSerializer().serializeToString(xml));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
