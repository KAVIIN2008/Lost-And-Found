import { Router } from 'express'
import { getCurrentUser, issueCsrfToken, login, logout, register } from '../controllers/authController.js'
import {
  requireAuth,
  verifyCsrf,
} from '../middleware/authMiddleware.js'
import { loginSchema, registerSchema } from '../validators/authValidator.js'
import { AppError } from '../utils/AppError.js'

const router = Router()

function validateBody(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body)
    if (!result.success) {
      const errorList = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }))
      next(new AppError(400, 'Please check the submitted information.', errorList))
      return
    }

    request.validatedBody = result.data
    next()
  }
}

router.get('/csrf', issueCsrfToken)
router.post('/register', verifyCsrf, validateBody(registerSchema), register)
router.post('/login', verifyCsrf, validateBody(loginSchema), login)
router.get('/me', requireAuth, getCurrentUser)
router.post('/logout', verifyCsrf, requireAuth, logout)

export default router
