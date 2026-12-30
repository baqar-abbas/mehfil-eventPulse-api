import { Router } from 'express';
import {
  cancelTicket,
  getMyTickets,
  getTicketById,
} from '../controllers/ticket.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';

const router = Router();

router.get('/my', requireAuth, requireRole('attendee'), getMyTickets);
router.get('/:id', requireAuth, requireRole('attendee'), getTicketById);
router.patch('/:id/cancel', requireAuth, requireRole('attendee'), cancelTicket);

export default router;