import crypto from 'crypto';
import mongoose from 'mongoose';
import { Event } from '../models/Event.model.js';
import { TICKET_STATUSES, Ticket } from '../models/Ticket.model.js';
import { ApiError } from '../utils/ApiError.js';
import { getPaymentStrategy } from './payment/payment.factory.js';

function generateTicketCode() {
  return `MEH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function generateQrToken() {
  return crypto.randomBytes(24).toString('hex');
}

export async function bookEventTicket(eventId, attendeeId) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.status !== 'published') {
    throw new ApiError(400, 'Cannot book a cancelled event');
  }

  const now = new Date();
  if (event.endDate <= now) {
    throw new ApiError(400, 'This event has already ended');
  }

  if (event.organizer.toString() === attendeeId.toString()) {
    throw new ApiError(400, 'Organizers cannot book tickets to their own event');
  }

  const existingActive = await Ticket.exists({
    event: event._id,
    attendee: attendeeId,
    status: { $in: ['valid', 'checked_in'] },
  });

  if (existingActive) {
    throw new ApiError(409, 'You already have an active ticket for this event');
  }

  const paymentFields = getPaymentStrategy(event.pricingType).buildInitialPayment(
    event
  );

  // Atomic seat reservation prevents overbooking under concurrent requests
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: 'published',
      endDate: { $gt: now },
      $expr: { $lt: ['$bookedSeats', '$capacity'] },
    },
    { $inc: { bookedSeats: 1 } },
    { returnDocument: 'after' }
  );

  if (!reservedEvent) {
    throw new ApiError(409, 'Sorry, this event is sold out or unavailable');
  }

  let ticket;
  try {
    ticket = await Ticket.create({
      event: event._id,
      attendee: attendeeId,
      ticketCode: generateTicketCode(),
      qrToken: generateQrToken(),
      status: 'valid',
      ...paymentFields,
    });
  } catch (error) {
    // Roll back seat reservation if ticket insertion fails (e.g., concurrent duplicate tap)
    await Event.findOneAndUpdate(
      { _id: event._id, bookedSeats: { $gt: 0 } },
      { $inc: { bookedSeats: -1 } }
    );

    if (error.code === 11000) {
      throw new ApiError(409, 'You already have an active ticket for this event');
    }
    throw error;
  }

  await ticket.populate([
    {
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    },
    { path: 'attendee', select: 'name email city' },
  ]);

  return ticket.toPublicJSON();
}

export async function getMyTickets(attendeeId) {
  const tickets = await Ticket.find({ attendee: attendeeId })
    .populate({
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    })
    .populate('attendee', 'name email city')
    .sort({ createdAt: -1 })
    .exec();

  return tickets.filter((t) => t.event != null).map((t) => t.toPublicJSON());
}

export async function getTicketById(ticketId, attendeeId) {
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new ApiError(400, 'Invalid ticket ID');
  }

  const ticket = await Ticket.findById(ticketId)
    .populate({
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    })
    .populate('attendee', 'name email city');

  if (!ticket || !ticket.event) {
    throw new ApiError(404, 'Ticket not found');
  }

  if (ticket.attendee._id.toString() !== attendeeId.toString()) {
    throw new ApiError(403, 'You are not allowed to view this ticket');
  }

  return ticket.toPublicJSON();
}

export async function cancelTicket(ticketId, attendeeId) {
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new ApiError(400, 'Invalid ticket ID');
  }

  const cancelledTicket = await Ticket.findOneAndUpdate(
    {
      _id: ticketId,
      attendee: attendeeId,
      status: 'valid',
    },
    {
      $set: {
        status: 'cancelled',
        cancelledAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  );

  if (!cancelledTicket) {
    const existing = await Ticket.findById(ticketId);
    if (!existing) {
      throw new ApiError(404, 'Ticket not found');
    }
    if (existing.attendee.toString() !== attendeeId.toString()) {
      throw new ApiError(403, 'You are not allowed to cancel this ticket');
    }
    if (existing.status === 'checked_in') {
      throw new ApiError(400, 'Cannot cancel a ticket that is already checked in');
    }
    throw new ApiError(400, 'Ticket is already cancelled');
  }

  await Event.findOneAndUpdate(
    { _id: cancelledTicket.event, bookedSeats: { $gt: 0 } },
    { $inc: { bookedSeats: -1 } }
  );

  await cancelledTicket.populate([
    {
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    },
    { path: 'attendee', select: 'name email city' },
  ]);

  return cancelledTicket.toPublicJSON();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function checkInTicket(eventId, organizerId, rawBody) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
  const qrToken = typeof body.qrToken === 'string' ? body.qrToken.trim() : '';
  const ticketCode =
    typeof body.ticketCode === 'string'
      ? body.ticketCode.trim().toUpperCase()
      : '';
  const confirmPayment = body.confirmPayment === true;

  if (!qrToken && !ticketCode) {
    throw new ApiError(400, 'QR token or ticket code is required');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizer.toString() !== organizerId.toString()) {
    throw new ApiError(403, 'You are not allowed to check in attendees for this event');
  }

  if (event.status === 'cancelled') {
    throw new ApiError(400, 'Cannot check in attendees for a cancelled event');
  }

  const lookup = qrToken ? { qrToken } : { ticketCode };
  const ticket = await Ticket.findOne(lookup)
    .populate({
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    })
    .populate('attendee', 'name email city');

  if (!ticket || !ticket.event) {
    throw new ApiError(404, 'Ticket not found');
  }

  if (ticket.event._id.toString() !== event._id.toString()) {
    throw new ApiError(400, 'This ticket belongs to a different event');
  }

  if (ticket.status === 'cancelled') {
    throw new ApiError(400, 'This ticket has been cancelled');
  }

  if (ticket.status === 'checked_in') {
    const checkedInTime = ticket.checkedInAt
      ? ticket.checkedInAt.toISOString()
      : 'earlier';
    throw new ApiError(409, `Already checked in (${checkedInTime})`);
  }

  // Two-step Pay at Venue confirmation prompt before marking ticket checked_in
  if (
    ticket.paymentMethod === 'pay_at_venue' &&
    ticket.paymentStatus === 'pending' &&
    !confirmPayment
  ) {
    return {
      paymentPending: true,
      checkedIn: false,
      ticket: ticket.toPublicJSON(),
    };
  }

  const updateSet = {
    status: 'checked_in',
    checkedInAt: new Date(),
  };

  if (
    ticket.paymentMethod === 'pay_at_venue' &&
    ticket.paymentStatus === 'pending'
  ) {
    updateSet.paymentStatus = 'paid';
    updateSet.amountPaid = ticket.amountDue;
  }

  // Atomic transition ensures a pass cannot be checked in twice concurrently
  const checkedInTicket = await Ticket.findOneAndUpdate(
    {
      _id: ticket._id,
      event: event._id,
      status: 'valid',
    },
    { $set: updateSet },
    { returnDocument: 'after' }
  )
    .populate({
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    })
    .populate('attendee', 'name email city');

  if (!checkedInTicket) {
    throw new ApiError(409, 'Ticket was already checked in or cancelled');
  }

  return {
    paymentPending: false,
    checkedIn: true,
    ticket: checkedInTicket.toPublicJSON(),
  };
}

export async function getEventAttendees(eventId, organizerId, rawQuery) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizer.toString() !== organizerId.toString()) {
    throw new ApiError(403, 'You are not allowed to view attendees for this event');
  }

  const query = rawQuery && typeof rawQuery === 'object' ? rawQuery : {};
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  const statusFilter =
    typeof query.status === 'string' ? query.status.trim().toLowerCase() : '';

  if (statusFilter && !TICKET_STATUSES.includes(statusFilter)) {
    throw new ApiError(
      400,
      `Status filter must be one of: ${TICKET_STATUSES.join(', ')}`
    );
  }

  const allTickets = await Ticket.find({ event: event._id })
    .populate({
      path: 'event',
      populate: { path: 'organizer', select: 'name organizationName city' },
    })
    .populate('attendee', 'name email city')
    .sort({ checkedInAt: -1, createdAt: -1 })
    .exec();

  const stats = allTickets.reduce(
    (acc, t) => {
      if (t.status === 'checked_in') acc.checkedInCount += 1;
      if (t.status === 'valid') acc.validCount += 1;
      if (t.status === 'cancelled') acc.cancelledCount += 1;
      if (
        t.status === 'valid' &&
        t.paymentMethod === 'pay_at_venue' &&
        t.paymentStatus === 'pending'
      ) {
        acc.pendingPaymentCount += 1;
      }
      if (t.paymentStatus === 'paid') {
        acc.totalCollected += Number(t.amountPaid) || 0;
      }
      return acc;
    },
    {
      checkedInCount: 0,
      bookedSeats: event.bookedSeats,
      capacity: event.capacity,
      validCount: 0,
      cancelledCount: 0,
      pendingPaymentCount: 0,
      totalCollected: 0,
      currency: event.currency || 'PKR',
    }
  );

  let filtered = allTickets;
  if (statusFilter) {
    filtered = filtered.filter((t) => t.status === statusFilter);
  }

  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filtered = filtered.filter(
      (t) =>
        regex.test(t.ticketCode || '') ||
        regex.test(t.attendee?.name || '') ||
        regex.test(t.attendee?.email || '')
    );
  }

  return {
    attendees: filtered.map((t) => t.toPublicJSON()),
    stats,
  };
}