import crypto from 'crypto';
import mongoose from 'mongoose';
import { Event } from '../models/Event.model.js';
import { Ticket } from '../models/Ticket.model.js';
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