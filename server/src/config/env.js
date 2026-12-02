import 'dotenv/config'
import { z } from 'zod'

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.string().url(),
  CLIENT_URLS: z.string().optional(),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long.'),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhd]$/, 'JWT_EXPIRES_IN must be a duration such as 1h or 15m.').default('1h'),
})

const parsedEnvironment = environmentSchema.safeParse(process.env)

if (!parsedEnvironment.success) {
  const details = parsedEnvironment.error.issues
    .map(({ path, message }) => \`\${path.join('.')}: \${message}\`)
    .join('; ')
  throw new Error(\`Invalid server environment: \${details}\`)
}

export const env = {
  nodeEnv: parsedEnvironment.data.NODE_ENV,
  port: parsedEnvironment.data.PORT,
  clientOrigins: [...new Set([
    parsedEnvironment.data.CLIENT_URL,
    ...(parsedEnvironment.data.CLIENT_URLS || '').split(',').map((url) => url.trim()).filter(Boolean),
  ].map((url) => new URL(url).origin))],
  clientUrl: new URL(parsedEnvironment.data.CLIENT_URL).origin,
  mongoUri: parsedEnvironment.data.MONGODB_URI,
  jwtSecret: parsedEnvironment.data.JWT_SECRET,
  jwtExpiresIn: parsedEnvironment.data.JWT_EXPIRES_IN,
  jwtCookieMaxAge: (() => {
    const [, value, unit] = parsedEnvironment.data.JWT_EXPIRES_IN.match(/^(\d+)([smhd])$/)
    const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit]
    return Number(value) * unitMs
  })(),
}
