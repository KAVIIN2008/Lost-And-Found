import { z } from 'zod'

export const createItemReportSchema = z.object({
  type: z.enum(['LOST', 'FOUND']),
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(3).max(1000),
  location: z.string().trim().min(2).max(160),
  reportedAt: z.string().datetime().optional(),
}).strict()

export const updateItemReportStatusSchema = z.object({
  status: z.enum(['OPEN', 'HANDED_OVER', 'RETURNED']),
}).strict()
