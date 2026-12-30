import { ApiResponse } from '../utils/ApiResponse.js';
import {
  bookEventTicket,
  cancelTicket as cancelTicketService,
  checkInTicket as checkInTicketService,
  getEventAttendees as getEventAttendeesService,
  getMyTickets as getMyTicketsService,
  getTicketById as getTicketByIdService,
} from '../services/ticket.service.js';

export async function bookEvent(req, res, next) {
  try {
    const ticket = await bookEventTicket(req.params.id, req.user._id);
    res.status(201).json(new ApiResponse(201, { ticket }, 'Ticket booked successfully'));
  } catch (error) {
    next(error);
  }
}

export async function getMyTickets(req, res, next) {
  try {
    const tickets = await getMyTicketsService(req.user._id);
    res.status(200).json(new ApiResponse(200, { tickets }, 'Tickets fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getTicketById(req, res, next) {
  try {
    const ticket = await getTicketByIdService(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, { ticket }, 'Ticket fetched'));
  } catch (error) {
    next(error);
  }
}

export async function cancelTicket(req, res, next) {
  try {
    const ticket = await cancelTicketService(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, { ticket }, 'Ticket cancelled'));
  } catch (error) {
    next(error);
  }
}

export async function checkInTicket(req, res, next) {
  try {
    const result = await checkInTicketService(
      req.params.id,
      req.user._id,
      req.body
    );
    const message = result.paymentPending
      ? 'Payment pending at venue. Confirm cash collection to complete check-in.'
      : 'Attendee checked in successfully';
    res.status(200).json(new ApiResponse(200, result, message));
  } catch (error) {
    next(error);
  }
}

export async function getEventAttendees(req, res, next) {
  try {
    const result = await getEventAttendeesService(
      req.params.id,
      req.user._id,
      req.query
    );
    res.status(200).json(new ApiResponse(200, result, 'Event attendees fetched'));
  } catch (error) {
    next(error);
  }
}
