import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  updateEvent,
} from '../controllers/event.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { uploadEventBanner } from '../middlewares/upload.middleware.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole('organizer'),
  uploadEventBanner,
  createEvent
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('organizer'),
  uploadEventBanner,
  updateEvent
);

router.delete('/:id', requireAuth, requireRole('organizer'), deleteEvent);

export default router;