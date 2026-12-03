import { Router } from 'express'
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

router.use(requireAuth)
router.get('/mine', listMyItemReports)
router.post('/', verifyCsrf, validateBody(createItemReportSchema), createItemReport)
router.patch('/:id/status', verifyCsrf, validateBody(updateItemReportStatusSchema), updateMyItemReportStatus)

export default router
