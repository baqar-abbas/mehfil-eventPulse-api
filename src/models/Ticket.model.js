import mongoose from 'mongoose';

export const TICKET_STATUSES = ['valid', 'checked_in', 'cancelled'];
export const PAYMENT_METHODS = ['free', 'pay_at_venue'];
export const PAYMENT_STATUSES = ['not_required', 'pending', 'paid', 'refunded'];

const ticketSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    attendee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    qrToken: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: 'valid',
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
    },
    amountDue: {
      type: Number,
      default: 0,
      min: 0,
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      default: 'PKR',
      uppercase: true,
      trim: true,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active tickets per attendee+event while permitting re-booking after cancellation
ticketSchema.index(
  { event: 1, attendee: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['valid', 'checked_in'] } },
  }
);
ticketSchema.index({ attendee: 1, createdAt: -1 });
ticketSchema.index({ event: 1, status: 1 });

ticketSchema.methods.toPublicJSON = function toPublicJSON() {
  const populatedEvent =
    this.event && typeof this.event === 'object' && this.event._id
      ? typeof this.event.toPublicJSON === 'function'
        ? this.event.toPublicJSON()
        : { id: this.event._id.toString() }
      : { id: this.event?.toString() || '' };

  // Hide online meeting link once ticket is cancelled
  if (this.status === 'cancelled' && populatedEvent.meetingLink) {
    populatedEvent.meetingLink = '';
  }

  const populatedAttendee =
    this.attendee && typeof this.attendee === 'object' && this.attendee._id
      ? {
          id: this.attendee._id.toString(),
          name: this.attendee.name,
          email: this.attendee.email,
          city: this.attendee.city || '',
        }
      : { id: this.attendee?.toString() || '' };

  return {
    id: this._id.toString(),
    ticketCode: this.ticketCode,
    qrToken: this.qrToken,
    status: this.status,
    paymentMethod: this.paymentMethod,
    paymentStatus: this.paymentStatus,
    amountDue: this.amountDue,
    amountPaid: this.amountPaid,
    currency: this.currency,
    checkedInAt: this.checkedInAt,
    cancelledAt: this.cancelledAt,
    createdAt: this.createdAt,
    event: populatedEvent,
    attendee: populatedAttendee,
  };
};

export const Ticket = mongoose.model('Ticket', ticketSchema);