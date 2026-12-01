import { Router } from 'express'
import {
  createItemReport,
  listMyItemReports,
  updateMyItemReportStatus,
} from '../controllers/itemReportController.js'
import { requireAuth, verifyCsrf } from '../middleware/authMiddleware.js'
import { createItemReportSchema, updateItemReportStatusSchema } from '../validators/itemReportValidator.js'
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

router.use(requireAuth)
router.get('/mine', listMyItemReports)
router.post('/', verifyCsrf, validateBody(createItemReportSchema), createItemReport)
router.patch('/:id/status', verifyCsrf, validateBody(updateItemReportStatusSchema), updateMyItemReportStatus)

export default router
