import { ApiResponse } from '../utils/ApiResponse.js';
import {
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
} from '../services/auth.service.js';

export async function register(req, res, next) {
  try {
    const result = await registerUser(req.body || {});
    res.status(201).json(new ApiResponse(201, result, 'Account created successfully'));
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginUser(req.body || {});
    res.status(200).json(new ApiResponse(200, result, 'Logged in successfully'));
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const result = await refreshSession(req.body?.refreshToken);
    res.status(200).json(new ApiResponse(200, result, 'Token refreshed'));
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await logoutUser(req.user._id);
    res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res) {
  res.status(200).json(
    new ApiResponse(200, { user: req.user.toPublicJSON() }, 'User fetched')
  );
}