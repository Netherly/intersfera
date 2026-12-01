import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { AppError } from '../lib/errors.js';
import { contentDisposition, safeOriginalName } from '../lib/fileName.js';
import { requireAuth } from '../middleware/auth.js';
import { canDownloadOfficeFile, officeCommand, officeSyncSite, officeView } from '../services/office.js';

const router = Router();
router.use(requireAuth);

const ALLOWED = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', '.doc', '.docx']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(env.uploadDir, 'office');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(path.extname(file.originalname).toLowerCase())) {
      cb(new Error('Допустимы PDF, изображения и Word'));
      return;
    }
    cb(null, true);
  },
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, include: { role_ref: true } });
    if (!user) throw new AppError(401, 'Пользователь не найден или заблокирован');
    res.json(await officeView(user));
  }),
);

router.post(
  '/commands',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, include: { role_ref: true } });
    if (!user) throw new AppError(401, 'Пользователь не найден или заблокирован');
    const rev = Number(req.body?.rev);
    const op = String(req.body?.op ?? '');
    if (!Number.isInteger(rev) || rev < 0 || !op) throw new AppError(400, 'Проверьте действие');
    res.json(await officeCommand(user, rev, op, (req.body?.args ?? {}) as Record<string, unknown>));
  }),
);

router.post(
  '/site',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, include: { role_ref: true } });
    if (!user) throw new AppError(401, 'Пользователь не найден или заблокирован');
    res.json(await officeSyncSite(user, Boolean(req.body?.confirmReset)));
  }),
);

router.post(
  '/files',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError(400, 'Выберите файл');
    const id = String(req.body?.id ?? '').trim();
    if (!/^[a-zA-Z0-9._-]{4,80}$/.test(id)) throw new AppError(400, 'Некорректный файл');
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(req.file.path)).digest('hex');
    const previous = await prisma.officeBlob.findUnique({ where: { id } });
    if (previous?.sha256 && previous.sha256 !== sha256) {
      fs.rmSync(req.file.path, { force: true });
      throw new AppError(409, 'Эта версия файла уже сохранена и не заменяется');
    }
    if (previous?.sha256 === sha256) {
      fs.rmSync(req.file.path, { force: true });
      res.status(200).json({ id, name: previous.name, size: previous.size, sha256 });
      return;
    }
    if (previous) fs.rmSync(previous.path, { force: true });
    const name = safeOriginalName(req.file.originalname);
    await prisma.officeBlob.upsert({
      where: { id },
      create: { id, name, mime: req.file.mimetype, size: req.file.size, path: req.file.path, sha256, user_id: req.user!.id },
      update: { name, mime: req.file.mimetype, size: req.file.size, path: req.file.path, sha256, user_id: req.user!.id },
    });
    res.status(201).json({ id, name, size: req.file.size, sha256 });
  }),
);

router.get(
  '/files/:id',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, include: { role_ref: true } });
    if (!user) throw new AppError(401, 'Пользователь не найден или заблокирован');
    const blob = await canDownloadOfficeFile(user, req.params.id);
    if (!blob) throw new AppError(404, 'Файл не найден');
    res.setHeader('Content-Disposition', contentDisposition(blob.name));
    res.sendFile(path.resolve(blob.path));
  }),
);

export default router;
