import { ApiResponse } from '../utils/ApiResponse.js';
import {
  getOrganizerPublicProfile,
  toggleFollowOrganizer,
} from '../services/organizer.service.js';

export async function getOrganizerProfile(req, res, next) {
  try {
    const result = await getOrganizerPublicProfile(req.params.id, req.user);
    res.status(200).json(new ApiResponse(200, result, 'Organizer profile fetched'));
  } catch (error) {
    next(error);
  }
}

export async function followOrganizer(req, res, next) {
  try {
    const result = await toggleFollowOrganizer(req.params.id, req.user._id);
    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          result,
          result.isFollowed ? 'Organizer followed' : 'Organizer unfollowed'
        )
      );
  } catch (error) {
    next(error);
  }
}