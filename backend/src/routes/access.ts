import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../lib/asyncHandler.js';
import { AppError } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { approveAccount, createPosition, disableAccount, dismissAccount, hidePosition, loadActor, pauseAll, registerAccount, rejectAccount, resumeAll, snapshot, updatePosition } from '../services/access.js';

const router = Router();

router.use(requireAuth);

const registerSchema = z.object({
  surname: z.string(),
  givenName: z.string(),
  middle: z.string().optional().default(''),
  login: z.string(),
  email: z.string().optional().default(''),
  requestedPosition: z.string(),
});

const approveSchema = z.object({
  position: z.string().optional().default(''),
  reason: z.string(),
  replace: z.boolean().optional().default(false),
  password: z.string().optional(),
});

const reasonSchema = z.object({
  reason: z.string(),
});

const positionSchema = z.object({
  title: z.string(),
  workplace: z.string(),
});

function read(schema: typeof positionSchema, body: unknown): z.output<typeof positionSchema>;
function read(schema: typeof registerSchema, body: unknown): z.output<typeof registerSchema>;
function read(schema: typeof approveSchema, body: unknown): z.output<typeof approveSchema>;
function read(schema: typeof reasonSchema, body: unknown): z.output<typeof reasonSchema>;
function read(schema: z.ZodTypeAny, body: unknown): unknown {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new AppError(400, parsed.error.issues[0]?.message ?? 'Проверьте поля');
  return parsed.data;
}

function userId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'Учётная запись не найдена');
  return id;
}

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    await loadActor(_req.user!.id);
    res.json(await snapshot());
  }),
);

router.post(
  '/positions',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.status(201).json(await createPosition(actor, read(positionSchema, req.body)));
  }),
);

router.patch(
  '/positions/:code',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await updatePosition(actor, req.params.code, read(positionSchema, req.body)));
  }),
);

router.post(
  '/positions/:code/hide',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await hidePosition(actor, req.params.code));
  }),
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.status(201).json(await registerAccount(actor, read(registerSchema, req.body)));
  }),
);

router.post(
  '/:id/approve',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await approveAccount(actor, userId(req.params.id), read(approveSchema, req.body)));
  }),
);

router.post(
  '/:id/reject',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await rejectAccount(actor, userId(req.params.id), read(reasonSchema, req.body).reason));
  }),
);

router.post(
  '/:id/disable',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await disableAccount(actor, userId(req.params.id), read(reasonSchema, req.body).reason));
  }),
);

router.post(
  '/:id/dismiss',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await dismissAccount(actor, userId(req.params.id)));
  }),
);

router.post(
  '/pause',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await pauseAll(actor, read(reasonSchema, req.body).reason));
  }),
);

router.post(
  '/resume',
  asyncHandler(async (req, res) => {
    const actor = await loadActor(req.user!.id);
    res.json(await resumeAll(actor, read(reasonSchema, req.body).reason));
  }),
);

export default router;
