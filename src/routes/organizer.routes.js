import { Router } from 'express';
import { getOrganizerEvents } from '../controllers/event.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';

const router = Router();

router.get('/events', requireAuth, requireRole('organizer'), getOrganizerEvents);

export default router;