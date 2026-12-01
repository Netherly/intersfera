import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../lib/prisma.js';

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = path.resolve('backups', stamp);
fs.mkdirSync(path.join(dir, 'files'), { recursive: true });

const row = await prisma.officeSnapshot.findUnique({ where: { id: 1 } });
fs.writeFileSync(path.join(dir, 'snapshot.json'), JSON.stringify(row ?? { empty: true }, null, 2));

const blobs = await prisma.officeBlob.findMany();
const manifest = [];
for (const blob of blobs) {
  const target = path.join(dir, 'files', `${blob.id}${path.extname(blob.name)}`);
  if (fs.existsSync(blob.path)) fs.copyFileSync(blob.path, target);
  manifest.push({ id: blob.id, name: blob.name, sha256: blob.sha256, size: blob.size, copied: fs.existsSync(target) });
}
fs.writeFileSync(path.join(dir, 'files.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(
  path.join(dir, 'README.txt'),
  'Копия журнала и файлов делопроизводства. Рядом нужен дамп базы: pg_dump сохраняет карточки, эта папка сохраняет файлы.\n',
);
console.log(dir);
await prisma.$disconnect();
