import mongoose from 'mongoose'
import ItemReport from '../models/ItemReport.js'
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
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function serializePublicReport(report) {
  return {
    id: report._id.toString(),
    type: report.type,
    name: report.name,
    category: report.category,
    description: report.description,
    location: report.location,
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
      .select('type name category description location reportedAt status createdAt updatedAt')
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
  const { type, name, category, description, location, reportedAt } = request.validatedBody
  const report = await ItemReport.create({
    owner: request.authUser._id,
    type,
    name,
    category,
    description,
    location,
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

  const report = await ItemReport.findOne({
    _id: request.params.id,
    owner: request.authUser._id,
  })

  if (!report) throw new AppError(404, 'This report was not found in your account.')
  if (report.status === 'CLAIMED') {
    throw new AppError(409, 'A claimed item cannot be reopened or otherwise changed.')
  }

  const { status } = request.validatedBody
  const allowedStatuses = report.type === 'FOUND'
    ? ['OPEN', 'HANDED_OVER']
    : ['OPEN', 'RETURNED']

  if (!allowedStatuses.includes(status)) {
    throw new AppError(
      400,
      report.type === 'FOUND'
        ? 'A found item can only be awaiting handover or marked as handed over.'
        : 'A lost item can only be marked as still missing or returned.',
    )
  }

  const updatedReport = await ItemReport.findOneAndUpdate(
    {
      _id: request.params.id,
      owner: request.authUser._id,
      status: { $ne: 'CLAIMED' },
    },
    { $set: { status } },
    { new: true },
  )

  if (!updatedReport) {
    throw new AppError(409, 'A claimed item cannot be reopened or otherwise changed.')
  }

  response.json({
    success: true,
    message: 'The report status was updated.',
    data: { report: serializeReport(updatedReport) },
  })
})
