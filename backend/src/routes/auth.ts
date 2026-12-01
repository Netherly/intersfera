import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { publicUser } from '../lib/publicUser.js';
import { requireAuth } from '../middleware/auth.js';
import { loginSchema } from '../schemas/auth.js';
import { loginBlockReason } from '../lib/accessRules.js';

const router = Router();

// Вход: проверка пароля и выдача JWT.
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { login: data.login },
      include: { role_ref: true },
    });
    if (!user || !(await bcrypt.compare(data.password, user.password_hash))) {
      res.status(401).json({ error: 'Неверный логин или пароль' });
      return;
    }
    const control = await prisma.platformControl.findUnique({ where: { id: 1 } });
    const block = loginBlockReason(
      {
        role: user.role,
        position: user.position,
        is_active: user.is_active,
        access_status: user.access_status,
        roleName: user.role_ref?.name ?? null,
      },
      control,
    );
    if (block) {
      res.status(403).json({ error: block });
      return;
    }

    const token = signToken({ userId: user.id, role: user.role, sv: user.session_version });
    res.json({ token, user: publicUser(user) });
  }),
);

// Текущий пользователь по токену.
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { role_ref: true },
    });
    res.json({ user: publicUser(user!) });
  }),
);

export default router;
