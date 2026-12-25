import mongoose from 'mongoose';
import { Event } from '../models/Event.model.js';
import { Follow } from '../models/Follow.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';

export async function getOrganizerPublicProfile(organizerId, currentUser = null) {
  if (!mongoose.Types.ObjectId.isValid(organizerId)) {
    throw new ApiError(400, 'Invalid organizer ID');
  }

  const organizer = await User.findOne({
    _id: organizerId,
    role: 'organizer',
  });

  if (!organizer) {
    throw new ApiError(404, 'Organizer not found');
  }

  const now = new Date();
  const [followerCount, followRecord, upcomingEvents] = await Promise.all([
    Follow.countDocuments({ organizer: organizer._id }),
    currentUser
      ? Follow.exists({ follower: currentUser._id, organizer: organizer._id })
      : null,
    Event.find({
      organizer: organizer._id,
      status: 'published',
      endDate: { $gte: now },
    })
      .populate('organizer', 'name organizationName city')
      .sort({ startDate: 1 })
      .limit(20)
      .exec(),
  ]);

  return {
    organizer: {
      id: organizer._id.toString(),
      name: organizer.name,
      organizationName: organizer.organizationName,
      city: organizer.city,
    },
    followerCount,
    isFollowed: Boolean(followRecord),
    upcomingEvents: upcomingEvents.map((ev) => {
      const json = ev.toPublicJSON();
      const isOwner =
        currentUser && organizer._id.toString() === currentUser._id.toString();
      if (!isOwner) json.meetingLink = '';
      return json;
    }),
  };
}

export async function toggleFollowOrganizer(organizerId, followerId) {
  if (!mongoose.Types.ObjectId.isValid(organizerId)) {
    throw new ApiError(400, 'Invalid organizer ID');
  }

  if (organizerId.toString() === followerId.toString()) {
    throw new ApiError(400, 'You cannot follow your own organizer account');
  }

  const organizer = await User.findOne({
    _id: organizerId,
    role: 'organizer',
  });

  if (!organizer) {
    throw new ApiError(404, 'Organizer not found');
  }

  const deleted = await Follow.findOneAndDelete({
    follower: followerId,
    organizer: organizer._id,
  });

  let isFollowed;
  if (deleted) {
    isFollowed = false;
  } else {
    await Follow.create({
      follower: followerId,
      organizer: organizer._id,
    });
    isFollowed = true;
  }

  const followerCount = await Follow.countDocuments({ organizer: organizer._id });

  return {
    isFollowed,
    followerCount,
  };
}