import mongoose from 'mongoose';
import {
  EVENT_CATEGORIES,
  EVENT_MODES,
  EVENT_STATUSES,
  Event,
  PRICING_TYPES,
  SUPPORTED_CURRENCIES,
} from '../models/Event.model.js';
import { ApiError } from '../utils/ApiError.js';
import { deleteLocalUpload } from '../utils/file.js';

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseDate(value, fieldName) {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new ApiError(400, `${fieldName} must be a valid ISO date string`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${fieldName} is invalid`);
  }
  return date;
}

function parsePositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new ApiError(400, `${fieldName} must be a positive whole number`);
  }
  return num;
}

function parseNonNegativeNumber(value, fieldName) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new ApiError(400, `${fieldName} must be a valid non-negative number`);
  }
  return num;
}

export async function createEvent(organizerId, rawBody, file) {
  const body = rawBody && typeof rawBody === 'object' ? rawBody : {};

  const title = asTrimmedString(body.title);
  const description = asTrimmedString(body.description);
  const category = asTrimmedString(body.category).toLowerCase();
  const mode = asTrimmedString(body.mode || 'in_person').toLowerCase();
  const city = asTrimmedString(body.city);
  const venue = asTrimmedString(body.venue);
  const meetingLink = asTrimmedString(body.meetingLink);
  const pricingType = asTrimmedString(body.pricingType || 'free').toLowerCase();
  const currency = asTrimmedString(body.currency || 'PKR').toUpperCase();

  if (title.length < 3) {
    throw new ApiError(400, 'Title must be at least 3 characters');
  }
  if (description.length < 10) {
    throw new ApiError(400, 'Description must be at least 10 characters');
  }
  if (!EVENT_CATEGORIES.includes(category)) {
    throw new ApiError(400, `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`);
  }
  if (!EVENT_MODES.includes(mode)) {
    throw new ApiError(400, `Mode must be one of: ${EVENT_MODES.join(', ')}`);
  }

  if (mode === 'in_person' && (!city || !venue)) {
    throw new ApiError(400, 'City and venue are required for in-person events');
  }

  const startDate = parseDate(body.startDate, 'Start date');
  const endDate = parseDate(body.endDate, 'End date');
  if (endDate <= startDate) {
    throw new ApiError(400, 'End date must be after start date');
  }

  const capacity = parsePositiveInt(body.capacity, 'Capacity');

  if (!PRICING_TYPES.includes(pricingType)) {
    throw new ApiError(400, `Pricing type must be one of: ${PRICING_TYPES.join(', ')}`);
  }
  if (!SUPPORTED_CURRENCIES.includes(currency)) {
    throw new ApiError(
      400,
      `Currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}`
    );
  }

  let price = 0;
  if (pricingType === 'pay_at_venue') {
    price = parseNonNegativeNumber(body.price, 'Price');
    if (price <= 0) {
      throw new ApiError(400, 'Price must be greater than 0 for Pay at Venue events');
    }
  }

  const bannerUrl = file ? `/uploads/events/${file.filename}` : '';

  const event = await Event.create({
    title,
    description,
    category,
    mode,
    city: mode === 'online' && !city ? 'Online' : city,
    venue: mode === 'in_person' ? venue : '',
    meetingLink: mode === 'online' ? meetingLink : '',
    startDate,
    endDate,
    capacity,
    pricingType,
    price,
    currency,
    bannerUrl,
    organizer: organizerId,
  });

  await event.populate('organizer', 'name organizationName city');
  return event.toPublicJSON();
}

export async function getOrganizerEvents(organizerId, filter = 'all') {
  const now = new Date();
  const normalizedFilter = asTrimmedString(filter).toLowerCase() || 'all';

  const allEvents = await Event.find({ organizer: organizerId })
    .populate('organizer', 'name organizationName city')
    .sort({ startDate: 1 })
    .exec();

  const stats = allEvents.reduce(
    (acc, ev) => {
      acc.totalEvents += 1;
      acc.totalBookedSeats += ev.bookedSeats;
      acc.totalCapacity += ev.capacity;
      if (ev.endDate >= now && ev.status === 'published') {
        acc.upcomingCount += 1;
      } else {
        acc.pastCount += 1;
      }
      return acc;
    },
    {
      totalEvents: 0,
      upcomingCount: 0,
      pastCount: 0,
      totalBookedSeats: 0,
      totalCapacity: 0,
    }
  );

  let filtered = allEvents;
  if (normalizedFilter === 'upcoming') {
    filtered = allEvents.filter(
      (ev) => ev.endDate >= now && ev.status === 'published'
    );
  } else if (normalizedFilter === 'past') {
    filtered = allEvents
      .filter((ev) => ev.endDate < now || ev.status === 'cancelled')
      .reverse();
  }

  return {
    events: filtered.map((ev) => ev.toPublicJSON()),
    stats,
  };
}

export async function updateEvent(eventId, organizerId, rawBody, file) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizer.toString() !== organizerId.toString()) {
    throw new ApiError(403, 'You are not allowed to edit this event');
  }

  const body = rawBody && typeof rawBody === 'object' ? rawBody : {};

  if (body.title !== undefined) {
    const title = asTrimmedString(body.title);
    if (title.length < 3) throw new ApiError(400, 'Title must be at least 3 characters');
    event.title = title;
  }

  if (body.description !== undefined) {
    const description = asTrimmedString(body.description);
    if (description.length < 10) {
      throw new ApiError(400, 'Description must be at least 10 characters');
    }
    event.description = description;
  }

  if (body.category !== undefined) {
    const category = asTrimmedString(body.category).toLowerCase();
    if (!EVENT_CATEGORIES.includes(category)) {
      throw new ApiError(400, `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`);
    }
    event.category = category;
  }

  if (body.mode !== undefined) {
    const mode = asTrimmedString(body.mode).toLowerCase();
    if (!EVENT_MODES.includes(mode)) {
      throw new ApiError(400, `Mode must be one of: ${EVENT_MODES.join(', ')}`);
    }
    event.mode = mode;
  }

  if (body.city !== undefined) event.city = asTrimmedString(body.city);
  if (body.venue !== undefined) event.venue = asTrimmedString(body.venue);
  if (body.meetingLink !== undefined) {
    event.meetingLink = asTrimmedString(body.meetingLink);
  }

  if (event.mode === 'in_person' && (!event.city || !event.venue)) {
    throw new ApiError(400, 'City and venue are required for in-person events');
  }
  if (event.mode === 'online') {
    event.venue = '';
    if (!event.city) event.city = 'Online';
  } else {
    event.meetingLink = '';
  }

  if (body.startDate !== undefined) {
    event.startDate = parseDate(body.startDate, 'Start date');
  }
  if (body.endDate !== undefined) {
    event.endDate = parseDate(body.endDate, 'End date');
  }
  if (event.endDate <= event.startDate) {
    throw new ApiError(400, 'End date must be after start date');
  }

  if (body.capacity !== undefined) {
    const capacity = parsePositiveInt(body.capacity, 'Capacity');
    if (capacity < event.bookedSeats) {
      throw new ApiError(
        400,
        `Capacity cannot be less than already booked seats (${event.bookedSeats})`
      );
    }
    event.capacity = capacity;
  }

  if (body.pricingType !== undefined) {
    const pricingType = asTrimmedString(body.pricingType).toLowerCase();
    if (!PRICING_TYPES.includes(pricingType)) {
      throw new ApiError(400, `Pricing type must be one of: ${PRICING_TYPES.join(', ')}`);
    }
    event.pricingType = pricingType;
  }

  if (body.currency !== undefined) {
    const currency = asTrimmedString(body.currency).toUpperCase();
    if (!SUPPORTED_CURRENCIES.includes(currency)) {
      throw new ApiError(
        400,
        `Currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}`
      );
    }
    event.currency = currency;
  }

  if (event.pricingType === 'free') {
    event.price = 0;
  } else if (body.price !== undefined) {
    const price = parseNonNegativeNumber(body.price, 'Price');
    if (price <= 0) {
      throw new ApiError(400, 'Price must be greater than 0 for Pay at Venue events');
    }
    event.price = price;
  } else if (event.price <= 0) {
    throw new ApiError(400, 'Price must be greater than 0 for Pay at Venue events');
  }

  if (body.status !== undefined) {
    const status = asTrimmedString(body.status).toLowerCase();
    if (!EVENT_STATUSES.includes(status)) {
      throw new ApiError(400, `Status must be one of: ${EVENT_STATUSES.join(', ')}`);
    }
    event.status = status;
  }

  const oldBannerUrl = event.bannerUrl;
  if (file) {
    event.bannerUrl = `/uploads/events/${file.filename}`;
  } else if (body.removeBanner === 'true' || body.removeBanner === true) {
    event.bannerUrl = '';
  }

  await event.save();
  if ((file || body.removeBanner === 'true' || body.removeBanner === true) && oldBannerUrl) {
    await deleteLocalUpload(oldBannerUrl);
  }

  await event.populate('organizer', 'name organizationName city');
  return event.toPublicJSON();
}

export async function deleteEvent(eventId, organizerId) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizer.toString() !== organizerId.toString()) {
    throw new ApiError(403, 'You are not allowed to delete this event');
  }

  if (event.bookedSeats > 0) {
    throw new ApiError(
      409,
      'Cannot delete an event that already has bookings. Cancel the event instead.'
    );
  }

  const oldBannerUrl = event.bannerUrl;
  await event.deleteOne();
  if (oldBannerUrl) {
    await deleteLocalUpload(oldBannerUrl);
  }
}