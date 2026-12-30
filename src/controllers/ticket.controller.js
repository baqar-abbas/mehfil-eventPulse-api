import { ApiResponse } from '../utils/ApiResponse.js';
import {
  bookEventTicket,
  cancelTicket as cancelTicketService,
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