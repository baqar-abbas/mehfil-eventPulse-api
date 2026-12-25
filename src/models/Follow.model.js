import mongoose from 'mongoose';

const followSchema = new mongoose.Schema(
  {
    follower: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate follows & keep follower lookups fast
followSchema.index({ follower: 1, organizer: 1 }, { unique: true });
followSchema.index({ organizer: 1 });

export const Follow = mongoose.model('Follow', followSchema);