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

  report.status = status
  await report.save()

  response.json({
    success: true,
    message: 'The report status was updated.',
    data: { report: serializeReport(report) },
  })
})
