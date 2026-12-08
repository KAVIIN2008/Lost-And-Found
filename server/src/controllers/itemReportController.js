import mongoose from 'mongoose'
import ItemReport from '../models/ItemReport.js'
import ItemPhoto from '../models/ItemPhoto.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

function serializeReport(report) {
  return {
    id: report.id,
    type: report.type,
    name: report.name,
    category: report.category,
    description: report.description,
    location: report.location,
    image: report.photo ? `/api/items/photos/${report.photo}` : null,
    imageAlt: report.name ? `Photo of ${report.name}` : 'Item photo',
    reportedAt: report.reportedAt,
    status: report.status,
    claimedAt: report.claimedAt ?? null,
    pendingClaimCount: (report.claimRequests ?? []).filter((claim) => claim.status === 'PENDING').length,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  }
}

export const listMyItemReports = asyncHandler(async (request, response) => {
  const reports = await ItemReport.find({ owner: request.authUser._id })
    .sort({ createdAt: -1 })
    .lean()

  response.json({
    success: true,
    message: 'Your item reports were retrieved.',
    data: { reports: reports.map((report) => serializeReport({ ...report, id: report._id.toString() })) },
  })
})

function escapeRegularExpression(value) {
  const specialCharacters = new Set(['.', '^', '

function serializePublicReport(report) {
  return {
    id: report._id.toString(),
    type: report.type,
    name: report.name,
    category: report.category,
    description: report.description,
    location: report.location,
    image: report.photo ? `/api/items/photos/${report.photo}` : null,
    imageAlt: report.name ? `Photo of ${report.name}` : 'Item photo',
    reportedAt: report.reportedAt,
    status: report.status,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  }
}

export const listPublicItemReports = asyncHandler(async (request, response) => {
  const { type, search, category, sort, page, limit } = request.validatedQuery
  const filter = { type, status: 'OPEN' }

  if (category) filter.category = category
  if (search) {
    const expression = new RegExp(escapeRegularExpression(search), 'i')
    filter.$or = [
      { name: expression },
      { description: expression },
      { location: expression },
    ]
  }

  const direction = sort === 'oldest' ? 1 : -1
  const offset = (page - 1) * limit
  const [reports, total] = await Promise.all([
    ItemReport.find(filter)
      .select('type name category description location photo reportedAt status createdAt updatedAt')
      .sort({ reportedAt: direction, createdAt: direction, _id: direction })
      .skip(offset)
      .limit(limit)
      .lean(),
    ItemReport.countDocuments(filter),
  ])
  const totalPages = Math.ceil(total / limit)

  response.json({
    success: true,
    message: 'Public item reports were retrieved.',
    data: {
      reports: reports.map(serializePublicReport),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    },
  })
})

export const createItemReport = asyncHandler(async (request, response) => {
  const { type, name, category, description, location, reportedAt, photoId } = request.validatedBody
  let photo = null

  if (photoId) {
    photo = await ItemPhoto.findOneAndUpdate(
      { _id: photoId, owner: request.authUser._id, usedAt: null },
      { $set: { usedAt: new Date(), expiresAt: null } },
      { new: true },
    )
    if (!photo) {
      throw new AppError(400, 'The uploaded photo is invalid, expired, or already attached to another report.')
    }
  }

  let report
  try {
    report = await ItemReport.create({
      owner: request.authUser._id,
      type,
      name,
      category,
      description,
      location,
      photo: photo?._id ?? null,
      reportedAt: reportedAt ? new Date(reportedAt) : new Date(),
      status: 'OPEN',
    })
  } catch (error) {
    if (photo) {
      await ItemPhoto.updateOne(
        { _id: photo._id, usedAt: photo.usedAt },
        { $set: { usedAt: null, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } },
      )
    }
    throw error
  }

  response.status(201).json({
    success: true,
    message: 'Your report was saved to your account.',
    data: { report: serializeReport(report) },
  })
})

export const updateMyItemReportStatus = asyncHandler(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    throw new AppError(400, 'The report ID is invalid.')
  }

  const { status } = request.validatedBody
  const allowedStatuses = status === 'HANDED_OVER'
    ? ['FOUND']
    : status === 'RETURNED'
      ? ['LOST']
      : ['LOST', 'FOUND']

  const update = { $set: { status } }
  const options = { new: true }

  if (status === 'HANDED_OVER') {
    update.$set['claimRequests.$[pending].status'] = 'REJECTED'
    update.$set['claimRequests.$[pending].decidedAt'] = new Date()
    options.arrayFilters = [{ 'pending.status': 'PENDING' }]
  }

  const report = await ItemReport.findOneAndUpdate(
    {
      _id: request.params.id,
      owner: request.authUser._id,
      type: { $in: allowedStatuses },
      status: { $ne: 'CLAIMED' },
    },
    update,
    options,
  )

  if (!report) {
    const ownedReport = await ItemReport.exists({
      _id: request.params.id,
      owner: request.authUser._id,
    })
    if (!ownedReport) throw new AppError(404, 'This report was not found in your account.')
    throw new AppError(409, 'A claimed item cannot be reopened or changed.')
  }

  response.json({
    success: true,
    message: status === 'HANDED_OVER'
      ? 'The report was marked as handed over and pending claim requests were closed.'
      : 'The report status was updated.',
    data: { report: serializeReport(report) },
  })
})
, '*', '+', '?', '(', ')', '[', ']', '{', '}', '|', '\\'])
  return [...value].map((character) => (
    specialCharacters.has(character) ? `\\${character}` : character
  )).join('')
}

function serializePublicReport(report) {
  return {
    id: report._id.toString(),
    type: report.type,
    name: report.name,
    category: report.category,
    description: report.description,
    location: report.location,
    image: report.photo ? `/api/items/photos/${report.photo}` : null,
    imageAlt: report.name ? `Photo of ${report.name}` : 'Item photo',
    reportedAt: report.reportedAt,
    status: report.status,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  }
}

export const listPublicItemReports = asyncHandler(async (request, response) => {
  const { type, search, category, sort, page, limit } = request.validatedQuery
  const filter = { type, status: 'OPEN' }

  if (category) filter.category = category
  if (search) {
    const expression = new RegExp(escapeRegularExpression(search), 'i')
    filter.$or = [
      { name: expression },
      { description: expression },
      { location: expression },
    ]
  }

  const direction = sort === 'oldest' ? 1 : -1
  const offset = (page - 1) * limit
  const [reports, total] = await Promise.all([
    ItemReport.find(filter)
      .select('type name category description location photo reportedAt status createdAt updatedAt')
      .sort({ reportedAt: direction, createdAt: direction, _id: direction })
      .skip(offset)
      .limit(limit)
      .lean(),
    ItemReport.countDocuments(filter),
  ])
  const totalPages = Math.ceil(total / limit)

  response.json({
    success: true,
    message: 'Public item reports were retrieved.',
    data: {
      reports: reports.map(serializePublicReport),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    },
  })
})

export const createItemReport = asyncHandler(async (request, response) => {
  const { type, name, category, description, location, reportedAt, photoId } = request.validatedBody
  let photo = null
  if (photoId) {
    photo = await ItemPhoto.findOne({ _id: photoId, owner: request.authUser._id, usedAt: null })
    if (!photo) throw new AppError(400, 'The uploaded photo is invalid, expired, or already attached to another report.')
  }
  const report = await ItemReport.create({
    owner: request.authUser._id,
    type,
    name,
    category,
    description,
    location,
    photo: photo?._id ?? null,
    reportedAt: reportedAt ? new Date(reportedAt) : new Date(),
    status: 'OPEN',
  })

  response.status(201).json({
    success: true,
    message: 'Your report was saved to your account.',
    data: { report: serializeReport(report) },
  })
})

export const updateMyItemReportStatus = asyncHandler(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    throw new AppError(400, 'The report ID is invalid.')
  }

  const { status } = request.validatedBody
  const allowedStatuses = status === 'HANDED_OVER'
    ? ['FOUND']
    : status === 'RETURNED'
      ? ['LOST']
      : ['LOST', 'FOUND']

  const update = { $set: { status } }
  const options = { new: true, runValidators: true }

  if (status === 'HANDED_OVER') {
    update.$set['claimRequests.$[pending].status'] = 'REJECTED'
    update.$set['claimRequests.$[pending].decidedAt'] = new Date()
    options.arrayFilters = [{ 'pending.status': 'PENDING' }]
  }

  const report = await ItemReport.findOneAndUpdate(
    {
      _id: request.params.id,
      owner: request.authUser._id,
      type: { $in: allowedStatuses },
      status: { $ne: 'CLAIMED' },
    },
    update,
    options,
  )

  if (!report) {
    const ownedReport = await ItemReport.exists({
      _id: request.params.id,
      owner: request.authUser._id,
    })
    if (!ownedReport) throw new AppError(404, 'This report was not found in your account.')
    throw new AppError(409, 'A claimed item cannot be reopened or changed.')
  }

  response.json({
    success: true,
    message: status === 'HANDED_OVER'
      ? 'The report was marked as handed over and pending claim requests were closed.'
      : 'The report status was updated.',
    data: { report: serializeReport(report) },
  })
})
