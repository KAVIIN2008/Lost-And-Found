import mongoose from 'mongoose'
import ItemPhoto from '../models/ItemPhoto.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const maximumPhotoSize = 10 * 1024 * 1024

export const uploadItemPhoto = asyncHandler(async (request, response) => {
  const data = request.body
  if (!Buffer.isBuffer(data) || data.length < 4 || data.length > maximumPhotoSize) {
    throw new AppError(400, 'Choose a JPEG photo smaller than 10 MB.')
  }
  if (data[0] !== 0xff || data[1] !== 0xd8 || data[data.length - 2] !== 0xff || data[data.length - 1] !== 0xd9) {
    throw new AppError(415, 'The uploaded file is not a valid JPEG photo.')
  }

  const photo = await ItemPhoto.create({
    owner: request.authUser._id,
    contentType: 'image/jpeg',
    data,
  })
  response.status(201).json({
    success: true,
    message: 'Photo uploaded securely.',
    data: { photoId: photo.id },
  })
})

export const getPublicItemPhoto = asyncHandler(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.photoId)) {
    throw new AppError(404, 'This item photo was not found.')
  }
  const photo = await ItemPhoto.findOne({ _id: request.params.photoId, usedAt: { $ne: null } }).select('contentType data')
  if (!photo) throw new AppError(404, 'This item photo was not found.')

  response.set({
    'Content-Type': photo.contentType,
    'Content-Length': String(photo.data.length),
    'Cache-Control': 'public, max-age=86400, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  })
  response.send(photo.data)
})
