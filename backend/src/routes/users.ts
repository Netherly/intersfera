import { Router } from 'express';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { changedKeys, logAudit } from '../lib/audit.js';
import { publicUser } from '../lib/publicUser.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { createUserSchema, updateUserSchema } from '../schemas/user.js';

const router = Router();

// Все операции с пользователями доступны только супер-админу.
router.use(requireAuth, requireSuperAdmin);

// Список пользователей.
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({ orderBy: { id: 'asc' }, include: { role_ref: true } });
    res.json(users.map(publicUser));
  }),
);

// Один пользователь.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: Number(req.params.id) },
      include: { role_ref: true },
    });
    if (!user) {
      res.status(404).json({ error: 'Пользователь не найден' });
      return;
    }
    res.json(publicUser(user));
  }),
);

// Создание пользователя.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = createUserSchema.parse(req.body);
    const password_hash = await bcrypt.hash(data.password, 10);
    // Супер-админ не привязан к кастомной роли; обычный пользователь — по role_id.
    const role_id = data.role === 'super_admin' ? null : data.role_id ?? null;
    const created = await prisma.user.create({
      data: {
        full_name: data.full_name,
        login: data.login,
        password_hash,
        role: data.role,
        role_id,
        departments: data.role === 'super_admin' ? [] : data.departments ?? [],
        access_status: 'active',
        password_set: true,
        approved_at: new Date(),
      },
    });
    const user = await prisma.user.update({
      where: { id: created.id },
      data: { staff_number: data.role === 'super_admin' ? '' : `СОТР-${String(created.id).padStart(4, '0')}` },
      include: { role_ref: true },
    });
    await logAudit({ userId: req.user!.id, entity: 'user', entityId: user.id, action: 'created', title: user.full_name });
    res.status(201).json(publicUser(user));
  }),
);

// Обновление пользователя (пароль меняется только если передан).
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = updateUserSchema.parse(req.body);
    const { password, ...rest } = data;
    const before = await prisma.user.findUnique({ where: { id: Number(req.params.id) } });
    if (!before) {
      res.status(404).json({ error: 'Пользователь не найден' });
      return;
    }
    // Супер-админ не должен держать кастомную роль.
    if (rest.role === 'super_admin') {
      rest.role_id = null;
      rest.departments = [];
    }
    const user = await prisma.user.update({
      where: { id: Number(req.params.id) },
      data: {
        ...rest,
        ...(password ? { password_hash: await bcrypt.hash(password, 10), password_set: true } : {}),
        ...(rest.is_active === false ? { access_status: 'blocked', session_version: { increment: 1 } } : {}),
        ...(rest.is_active === true ? { access_status: 'active' } : {}),
      },
      include: { role_ref: true },
    });
    const fields = changedKeys(before, { ...rest, ...(password ? { password: true } : {}) });
    if (fields.length > 0) {
      await logAudit({
        userId: req.user!.id,
        entity: 'user',
        entityId: user.id,
        action: 'updated',
        title: user.full_name,
        payload: { fields },
      });
    }
    res.json(publicUser(user));
  }),
);

// Физическое удаление пользователя (блокировка — отдельно, через PATCH is_active).
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user!.id) {
      res.status(400).json({ error: 'Нельзя удалить самого себя' });
      return;
    }
    try {
      const removed = await prisma.user.delete({ where: { id } });
      await logAudit({ userId: req.user!.id, entity: 'user', entityId: id, action: 'deleted', title: removed.full_name });
      res.json({ ok: true });
    } catch (e) {
      // P2003 — на пользователя ссылаются заказы/движения/финансы/история
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
        res.status(409).json({
          error: 'Нельзя удалить: у пользователя есть связанные записи. Используйте блокировку.',
        });
        return;
      }
      throw e;
    }
  }),
);

export default router;
