import { Router } from 'express';
import { getOrganizerEvents } from '../controllers/event.controller.js';
import {
  followOrganizer,
  getOrganizerProfile,
} from '../controllers/organizer.controller.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';

const router = Router();

router.get('/events', requireAuth, requireRole('organizer'), getOrganizerEvents);
router.get('/:id', optionalAuth, getOrganizerProfile);
router.post('/:id/follow', requireAuth, followOrganizer);

export default router;