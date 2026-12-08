import mongoose from 'mongoose'
import { AppError } from '../utils/AppError.js'

export function notFoundHandler(request, _response, next) {
  next(new AppError(404, `Route not found: ${request.method} ${request.path}`))
}

export function errorHandler(error, _request, response, _next) {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.errors ? { errors: error.errors } : {}),
    })
    return
  }

  if (error?.type === 'entity.too.large') {
    response.status(413).json({ success: false, message: 'The uploaded photo is larger than the 10 MB limit.' })
    return
  }

  if (error?.type === 'entity.parse.failed') {
    response.status(400).json({
      success: false,
      message: 'Request body contains invalid JSON.',
    })
    return
  }

  if (error?.code === 11000) {
    response.status(409).json({
      success: false,
      message: 'An account with this email already exists.',
      errors: [{ field: 'email', message: 'Email is already registered.' }],
    })
    return
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    response.status(400).json({
      success: false,
      message: 'The submitted data is invalid.',
    })
    return
  }

  console.error(error)
  response.status(500).json({
    success: false,
    message: 'An unexpected server error occurred.',
  })
}
