import fs from 'node:fs';

const source = new URL(
  '../../Интерсфера/SED-ZHIS-server-handoff-v77-2026-11-23/source/app.js',
  import.meta.url,
);
const text = fs.readFileSync(source, 'utf8');
const match = text.match(/const V65_LETTERHEAD_BASE64="([^"]+)"/);
if (!match) throw new Error('Бланк в демо не найден');
const bytes = Buffer.from(match[1], 'base64');
const dir = new URL('../public/office/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(new URL('letterhead.docx', dir), bytes);
console.log(`bytes ${bytes.length} ${bytes.subarray(0, 2).toString()}`);
