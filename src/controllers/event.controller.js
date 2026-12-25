import { ApiResponse } from '../utils/ApiResponse.js';
import { deleteLocalUpload } from '../utils/file.js';
import {
  createEvent as createEventService,
  deleteEvent as deleteEventService,
  getEventById as getEventByIdService,
  getOrganizerEvents as getOrganizerEventsService,
  getPublicEvents as getPublicEventsService,
  updateEvent as updateEventService,
} from '../services/event.service.js';

export async function getPublicEvents(req, res, next) {
  try {
    const result = await getPublicEventsService(req.query, req.user);
    res.status(200).json(new ApiResponse(200, result, 'Events fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getEventById(req, res, next) {
  try {
    const result = await getEventByIdService(req.params.id, req.user);
    res.status(200).json(new ApiResponse(200, result, 'Event details fetched'));
  } catch (error) {
    next(error);
  }
}

export async function createEvent(req, res, next) {
  try {
    const event = await createEventService(req.user._id, req.body, req.file);
    res.status(201).json(new ApiResponse(201, { event }, 'Event created successfully'));
  } catch (error) {
    if (req.file) {
      await deleteLocalUpload(`/uploads/events/${req.file.filename}`);
    }
    next(error);
  }
}

export async function getOrganizerEvents(req, res, next) {
  try {
    const result = await getOrganizerEventsService(req.user._id, req.query?.filter);
    res.status(200).json(new ApiResponse(200, result, 'Organizer events fetched'));
  } catch (error) {
    next(error);
  }
}

export async function updateEvent(req, res, next) {
  try {
    const event = await updateEventService(
      req.params.id,
      req.user._id,
      req.body,
      req.file
    );
    res.status(200).json(new ApiResponse(200, { event }, 'Event updated successfully'));
  } catch (error) {
    if (req.file) {
      await deleteLocalUpload(`/uploads/events/${req.file.filename}`);
    }
    next(error);
  }
}

export async function deleteEvent(req, res, next) {
  try {
    await deleteEventService(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, null, 'Event deleted successfully'));
  } catch (error) {
    next(error);
  }
}