import mongoose from 'mongoose';

export const EVENT_CATEGORIES = [
  'tech',
  'university',
  'sports',
  'workshop',
  'cultural',
  'community',
  'other',
];

export const EVENT_MODES = ['in_person', 'online'];
export const PRICING_TYPES = ['free', 'pay_at_venue'];
export const EVENT_STATUSES = ['published', 'cancelled'];
export const SUPPORTED_CURRENCIES = ['PKR', 'USD', 'AED', 'SAR', 'GBP', 'EUR'];

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: [true, 'Event category is required'],
    },
    mode: {
      type: String,
      enum: EVENT_MODES,
      default: 'in_person',
      required: true,
    },
    city: {
      type: String,
      trim: true,
      maxlength: [80, 'City cannot exceed 80 characters'],
      default: '',
    },
    venue: {
      type: String,
      trim: true,
      maxlength: [200, 'Venue cannot exceed 200 characters'],
      default: '',
    },
    meetingLink: {
      type: String,
      trim: true,
      maxlength: [500, 'Meeting link cannot exceed 500 characters'],
      default: '',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date and time are required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date and time are required'],
    },
    capacity: {
      type: Number,
      required: [true, 'Seat capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      max: [100000, 'Capacity cannot exceed 100,000'],
    },
    bookedSeats: {
      type: Number,
      default: 0,
      min: [0, 'Booked seats cannot be negative'],
    },
    pricingType: {
      type: String,
      enum: PRICING_TYPES,
      default: 'free',
      required: true,
    },
    price: {
      type: Number,
      default: 0,
      min: [0, 'Price cannot be negative'],
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'PKR',
      uppercase: true,
      trim: true,
    },
    bannerUrl: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: 'published',
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for Phase 3 discovery search & organizer dashboard queries
eventSchema.index({ title: 'text', description: 'text', city: 'text' });
eventSchema.index({ status: 1, startDate: 1, city: 1, category: 1 });
eventSchema.index({ organizer: 1, startDate: -1 });

eventSchema.methods.toPublicJSON = function toPublicJSON() {
  const organizerObj =
    this.organizer && typeof this.organizer === 'object' && this.organizer._id
      ? {
          id: this.organizer._id.toString(),
          name: this.organizer.name,
          organizationName: this.organizer.organizationName || '',
          city: this.organizer.city || '',
        }
      : { id: this.organizer?.toString() || '' };

  return {
    id: this._id.toString(),
    title: this.title,
    description: this.description,
    category: this.category,
    mode: this.mode,
    city: this.city,
    venue: this.venue,
    meetingLink: this.meetingLink,
    startDate: this.startDate,
    endDate: this.endDate,
    capacity: this.capacity,
    bookedSeats: this.bookedSeats,
    remainingSeats: Math.max(0, this.capacity - this.bookedSeats),
    pricingType: this.pricingType,
    price: this.price,
    currency: this.currency,
    bannerUrl: this.bannerUrl,
    status: this.status,
    organizer: organizerObj,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Event = mongoose.model('Event', eventSchema);