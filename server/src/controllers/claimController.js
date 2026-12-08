import mongoose from 'mongoose'
import ItemReport from '../models/ItemReport.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

function assertObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(400, `The ${label} is invalid.`)
  }
}

function serializeClaim(claim) {
  const claimant = claim.claimant && typeof claim.claimant === 'object'
    ? {
        id: claim.claimant._id?.toString?.() ?? claim.claimant.toString(),
        fullName: claim.claimant.fullName,
        role: claim.claimant.role,
      }
    : { id: claim.claimant?.toString?.() ?? '' }

  return {
    id: claim._id.toString(),
    claimant,
    status: claim.status,
    createdAt: claim.createdAt,
    decidedAt: claim.decidedAt,
  }
}

function serializeReport(report, { includeClaims = false } = {}) {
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
    claimedAt: report.claimedAt,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    ...(includeClaims ? { claims: (report.claimRequests ?? []).map(serializeClaim) } : {}),
  }
}

export const submitClaimRequest = asyncHandler(async (request, response) => {
  assertObjectId(request.params.id, 'item ID')

  const report = await ItemReport.findById(request.params.id)
  if (!report || report.type !== 'FOUND' || report.status !== 'OPEN') {
    throw new AppError(404, 'This found item is no longer available to claim.')
  }
  if (report.owner.equals(request.authUser._id)) {
    throw new AppError(403, 'You cannot submit a claim for an item you reported.')
  }

  const updated = await ItemReport.findOneAndUpdate(
    {
      _id: request.params.id,
      type: 'FOUND',
      status: 'OPEN',
      claimRequests: {
        $not: {
          $elemMatch: {
            claimant: request.authUser._id,
            status: { $in: ['PENDING', 'APPROVED'] },
          },
        },
      },
    },
    {
      $push: {
        claimRequests: {
          claimant: request.authUser._id,
          status: 'PENDING',
          createdAt: new Date(),
        },
      },
    },
    { new: true },
  )

  if (!updated) {
    throw new AppError(409, 'You already have an active claim request for this item, or it is no longer available.')
  }

  response.status(201).json({
    success: true,
    message: 'Your claim request was sent to the person who reported this item.',
    data: { report: serializeReport(updated) },
  })
})

export const listReceivedClaimRequests = asyncHandler(async (request, response) => {
  const reports = await ItemReport.find({
    owner: request.authUser._id,
    'claimRequests.0': { $exists: true },
  })
    .populate('claimRequests.claimant', 'fullName role')
    .sort({ updatedAt: -1 })
    .lean()

  response.json({
    success: true,
    message: 'Your incoming claim requests were retrieved.',
    data: {
      reports: reports.map((report) => serializeReport(report, { includeClaims: true })),
    },
  })
})

export const listMyClaimedItems = asyncHandler(async (request, response) => {
  const reports = await ItemReport.find({
    claimedBy: request.authUser._id,
    status: 'CLAIMED',
  })
    .sort({ claimedAt: -1 })
    .lean()

  response.json({
    success: true,
    message: 'Your claimed items were retrieved.',
    data: { reports: reports.map((report) => serializeReport(report)) },
  })
})

export const listClaimRequestsForReport = asyncHandler(async (request, response) => {
  assertObjectId(request.params.id, 'item ID')

  const report = await ItemReport.findOne({
    _id: request.params.id,
    owner: request.authUser._id,
    type: 'FOUND',
  })
    .populate('claimRequests.claimant', 'fullName role')
    .lean()

  if (!report) throw new AppError(404, 'This found report was not found in your account.')

  response.json({
    success: true,
    message: 'Claim requests for this report were retrieved.',
    data: { report: serializeReport(report, { includeClaims: true }) },
  })
})

export const approveClaimRequest = asyncHandler(async (request, response) => {
  assertObjectId(request.params.id, 'item ID')
  assertObjectId(request.params.claimId, 'claim request ID')
  const isReportOwner = await ItemReport.exists({ _id: request.params.id, owner: request.authUser._id, type: 'FOUND' })
  if (!isReportOwner) throw new AppError(404, 'This found report was not found in your account.')

  const filter = {
    _id: request.params.id,
    owner: request.authUser._id,
    type: 'FOUND',
    status: 'OPEN',
    claimRequests: {
      $elemMatch: { _id: request.params.claimId, status: 'PENDING' },
    },
  }
  const pendingReport = await ItemReport.findOne(filter).select('claimRequests')
  const pendingClaim = pendingReport?.claimRequests.id(request.params.claimId)

  if (!pendingClaim) {
    throw new AppError(409, 'This claim request has already been handled, or the item is no longer available.')
  }

  const decidedAt = new Date()
  const report = await ItemReport.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'CLAIMED',
        claimedBy: pendingClaim.claimant,
        claimedAt: decidedAt,
        'claimRequests.$[approved].status': 'APPROVED',
        'claimRequests.$[approved].decidedAt': decidedAt,
        'claimRequests.$[other].status': 'REJECTED',
        'claimRequests.$[other].decidedAt': decidedAt,
      },
    },
    {
      new: true,
      arrayFilters: [
        { 'approved._id': pendingClaim._id, 'approved.status': 'PENDING' },
        { 'other.status': 'PENDING', 'other._id': { $ne: pendingClaim._id } },
      ],
    },
  )

  if (!report) {
    throw new AppError(409, 'This claim request has already been handled, or the item is no longer available.')
  }

  response.json({
    success: true,
    message: 'The claim was approved. The item has been removed from active listings.',
    data: { report: serializeReport(report, { includeClaims: true }) },
  })
})

export const rejectClaimRequest = asyncHandler(async (request, response) => {
  assertObjectId(request.params.id, 'item ID')
  assertObjectId(request.params.claimId, 'claim request ID')
  const isReportOwner = await ItemReport.exists({ _id: request.params.id, owner: request.authUser._id, type: 'FOUND' })
  if (!isReportOwner) throw new AppError(404, 'This found report was not found in your account.')

  const report = await ItemReport.findOneAndUpdate(
    {
      _id: request.params.id,
      owner: request.authUser._id,
      type: 'FOUND',
      status: 'OPEN',
      claimRequests: {
        $elemMatch: { _id: request.params.claimId, status: 'PENDING' },
      },
    },
    {
      $set: {
        'claimRequests.$.status': 'REJECTED',
        'claimRequests.$.decidedAt': new Date(),
      },
    },
    { new: true, runValidators: true },
  )

  if (!report) {
    throw new AppError(409, 'This claim request has already been handled, or the item is no longer available.')
  }

  response.json({
    success: true,
    message: 'The claim request was rejected.',
    data: { report: serializeReport(report, { includeClaims: true }) },
  })
})
