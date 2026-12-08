import express, { Router } from 'express'
import {
  createItemReport,
  listPublicItemReports,
  listMyItemReports,
  updateMyItemReportStatus,
} from '../controllers/itemReportController.js'
import { requireAuth, verifyCsrf } from '../middleware/authMiddleware.js'
import {
  createItemReportSchema,
  publicItemReportQuerySchema,
  updateItemReportStatusSchema,
} from '../validators/itemReportValidator.js'
import { AppError } from '../utils/AppError.js'
import { getPublicItemPhoto, uploadItemPhoto } from '../controllers/itemPhotoController.js'
import {
  approveClaimRequest,
  listClaimRequestsForReport,
  listMyClaimedItems,
  listReceivedClaimRequests,
  rejectClaimRequest,
  submitClaimRequest,
} from '../controllers/claimController.js'

const router = Router()

function validateBody(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body)
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }))
      next(new AppError(400, 'Please check the submitted report details.', errors))
      return
    }

    request.validatedBody = result.data
    next()
  }
}

function validateQuery(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.query)
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }))
      next(new AppError(400, 'Please check the item listing filters.', errors))
      return
    }

    request.validatedQuery = result.data
    next()
  }
}

router.get('/', validateQuery(publicItemReportQuerySchema), listPublicItemReports)
router.get('/photos/:photoId', getPublicItemPhoto)

router.use(requireAuth)
router.post('/photos', verifyCsrf, express.raw({ type: 'image/jpeg', limit: '10mb' }), uploadItemPhoto)
router.get('/mine', listMyItemReports)
router.get('/claimed/mine', listMyClaimedItems)
router.get('/claims/received', listReceivedClaimRequests)
router.get('/:id/claims', listClaimRequestsForReport)
router.post('/:id/claims', verifyCsrf, submitClaimRequest)
router.patch('/:id/claims/:claimId/approve', verifyCsrf, approveClaimRequest)
router.patch('/:id/claims/:claimId/reject', verifyCsrf, rejectClaimRequest)
router.post('/', verifyCsrf, validateBody(createItemReportSchema), createItemReport)
router.patch('/:id/status', verifyCsrf, validateBody(updateItemReportStatusSchema), updateMyItemReportStatus)

export default router
