import bcrypt from 'bcryptjs';
import { USER_ROLES, User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';

async function issueSessionTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshToken = hashToken(refreshToken);
  await user.save({ validateBeforeSave: false });

  return {
    user: user.toPublicJSON(),
    accessToken,
    refreshToken,
  };
}

export async function registerUser({
  name,
  email,
  password,
  role = 'attendee',
  organizationName = '',
  city = '',
}) {
  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    throw new ApiError(400, 'Name, email, and password are required');
  }

  if (password.length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters long');
  }

  if (!USER_ROLES.includes(role)) {
    throw new ApiError(400, `Role must be one of: ${USER_ROLES.join(', ')}`);
  }

  const trimmedOrg = typeof organizationName === 'string' ? organizationName.trim() : '';
  const trimmedCity = typeof city === 'string' ? city.trim() : '';

  if (role === 'organizer' && !trimmedOrg) {
    throw new ApiError(400, 'Organization name is required for organizer accounts');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    organizationName: role === 'organizer' ? trimmedOrg : '',
    city: trimmedCity,
  });

  return issueSessionTokens(user);
}

export async function loginUser({ email, password }) {
  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password
  ) {
    throw new ApiError(400, 'Email and password are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  return issueSessionTokens(user);
}

export async function refreshSession(incomingRefreshToken) {
  if (typeof incomingRefreshToken !== 'string' || !incomingRefreshToken) {
    throw new ApiError(400, 'Refresh token is required');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingRefreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.sub).select('+refreshToken');
  if (!user || !user.refreshToken) {
    throw new ApiError(401, 'Session expired. Please log in again');
  }

  if (user.refreshToken !== hashToken(incomingRefreshToken)) {
    // Invalidate stored token on mismatch to guard against replay
    user.refreshToken = null;
    await user.save({ validateBeforeSave: false });
    throw new ApiError(401, 'Invalid refresh token');
  }

  return issueSessionTokens(user);
}

export async function logoutUser(userId) {
  await User.findByIdAndUpdate(userId, { refreshToken: null });
}