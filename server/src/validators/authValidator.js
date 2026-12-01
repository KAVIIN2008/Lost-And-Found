import { z } from 'zod'
import { userRoles } from '../models/User.js'

const publicRoles = [userRoles.STUDENT, userRoles.FACULTY]

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128),
  role: z.enum(publicRoles),
}).strict()

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
}).strict()
