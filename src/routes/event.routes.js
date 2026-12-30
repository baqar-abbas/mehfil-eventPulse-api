import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  getEventById,
  getPublicEvents,
  updateEvent,
} from '../controllers/event.controller.js';
import {
  bookEvent,
  checkInTicket,
  getEventAttendees,
} from '../controllers/ticket.controller.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { uploadEventBanner } from '../middlewares/upload.middleware.js';

const router = Router();

router.get('/', optionalAuth, getPublicEvents);
router.get('/:id', optionalAuth, getEventById);

router.post('/:id/book', requireAuth, requireRole('attendee'), bookEvent);
router.post('/:id/check-in', requireAuth, requireRole('organizer'), checkInTicket);
router.get('/:id/attendees', requireAuth, requireRole('organizer'), getEventAttendees);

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
