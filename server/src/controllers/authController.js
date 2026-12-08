import { randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { env } from '../config/env.js'
import {
  authCookieName,
  clearAuthCookies,
  csrfCookieName,
  csrfCookieOptions,
  setAuthCookie,
} from '../middleware/authMiddleware.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const bcryptRounds = 12
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString('hex'), bcryptRounds)

function safeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    profileImageUrl: user.profileImageUrl || '',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function createSessionToken(user) {
  return jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256',
    subject: user.id,
    issuer: 'campusfind-api',
    audience: 'campusfind-client',
    expiresIn: env.jwtExpiresIn,
  })
}

function respondWithSession(response, user, statusCode, message) {
  const token = createSessionToken(user)
  setAuthCookie(response, token)
  response.status(statusCode).json({
    success: true,
    message,
    data: { user: safeUser(user) },
  })
}

export const issueCsrfToken = (request, response) => {
  const csrfToken = randomBytes(32).toString('hex')
  // Remove the old auth-only CSRF cookie before setting the shared API cookie.
  response.clearCookie(csrfCookieName, { ...csrfCookieOptions(), path: '/api/auth' })
  response.cookie(csrfCookieName, csrfToken, csrfCookieOptions())
  response.json({
    success: true,
    message: 'Request verification token issued.',
    data: { csrfToken },
  })
}

export const register = asyncHandler(async (request, response) => {
  const { fullName, email, password, role } = request.validatedBody
  const existingUser = await User.exists({ email })
  if (existingUser) throw new AppError(409, 'An account with this email already exists.')

  const passwordHash = await bcrypt.hash(password, bcryptRounds)
  const user = await User.create({ fullName, email, passwordHash, role })
  respondWithSession(response, user, 201, 'Account created successfully.')
})

const maxFailedLoginAttempts = 3
const loginLockDurationMs = 3 * 60 * 1000

function loginLockMessage(retryAfterSeconds) {
  const minutes = Math.ceil(retryAfterSeconds / 60)
  return `Too many incorrect login attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`
}

export const login = asyncHandler(async (request, response) => {
  const { email, password } = request.validatedBody
  const user = await User.findOne({ email }).select('+passwordHash +failedLoginAttempts +loginLockedUntil')

  if (user?.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
    const retryAfterSeconds = Math.ceil((user.loginLockedUntil.getTime() - Date.now()) / 1000)
    response.set('Retry-After', String(retryAfterSeconds))
    throw new AppError(429, loginLockMessage(retryAfterSeconds))
  }

  if (user?.loginLockedUntil && user.loginLockedUntil.getTime() <= Date.now()) {
    await User.updateOne(
      { _id: user._id, loginLockedUntil: user.loginLockedUntil },
      { $set: { failedLoginAttempts: 0, loginLockedUntil: null } },
    )
    user.failedLoginAttempts = 0
    user.loginLockedUntil = null
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user ? user.passwordHash : await dummyPasswordHash,
  )

  if (!user || !passwordMatches) {
    if (user) {
      const now = new Date()
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          $or: [
            { loginLockedUntil: null },
            { loginLockedUntil: { $exists: false } },
            { loginLockedUntil: { $lte: now } },
          ],
        },
        [
          {
            $set: {
              failedLoginAttempts: {
                $add: [{ $ifNull: ['$failedLoginAttempts', 0] }, 1],
              },
            },
          },
          {
            $set: {
              loginLockedUntil: {
                $cond: [
                  { $gte: ['$failedLoginAttempts', maxFailedLoginAttempts] },
                  new Date(now.getTime() + loginLockDurationMs),
                  null,
                ],
              },
            },
          },
        ],
        { new: true, projection: { failedLoginAttempts: 1, loginLockedUntil: 1 } },
      )

      if (!updatedUser) {
        const currentUser = await User.findById(user._id).select('+loginLockedUntil')
        const retryAfterSeconds = Math.max(1, Math.ceil(((currentUser?.loginLockedUntil?.getTime() || Date.now() + loginLockDurationMs) - Date.now()) / 1000))
        response.set('Retry-After', String(retryAfterSeconds))
        throw new AppError(429, loginLockMessage(retryAfterSeconds))
      }

      if (updatedUser.loginLockedUntil) {
        const retryAfterSeconds = Math.max(1, Math.ceil((updatedUser.loginLockedUntil.getTime() - Date.now()) / 1000))
        response.set('Retry-After', String(retryAfterSeconds))
        throw new AppError(429, loginLockMessage(retryAfterSeconds))
      }
    }

    throw new AppError(401, 'Email or password is incorrect.')
  }

  await User.updateOne(
    { _id: user._id },
    { $set: { failedLoginAttempts: 0, loginLockedUntil: null } },
  )
  respondWithSession(response, user, 200, 'Signed in successfully.')
})

export const getCurrentUser = (request, response) => {
  // Migrate sessions created before the shared /api cookie path was introduced.
  setAuthCookie(response, request.cookies?.[authCookieName])
  response.json({
    success: true,
    message: 'Authenticated profile retrieved.',
    data: { user: safeUser(request.authUser) },
  })
}

export const logout = (_request, response) => {
  clearAuthCookies(response)
  response.json({
    success: true,
    message: 'Signed out on this device. The stateless token remains valid until it expires if it was copied.',
    data: null,
  })
}
