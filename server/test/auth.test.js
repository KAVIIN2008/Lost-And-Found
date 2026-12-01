import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import request from 'supertest'

process.env.NODE_ENV = 'test'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.JWT_SECRET = 'test-only-secret-with-more-than-thirty-two-characters'
process.env.JWT_EXPIRES_IN = '1h'
process.env.PORT = '5000'

let app
let User
let ItemReport
let mongoServer
let connectDatabase
let disconnectDatabase

const origin = process.env.CLIENT_URL
const student = {
  fullName: 'Campus Student',
  email: 'student@example.com',
  password: 'secure-password-123',
  role: 'STUDENT',
}

async function getCsrfToken(agent) {
  const response = await agent.get('/api/auth/csrf').set('Origin', origin).expect(200)
  return response.body.data.csrfToken
}

function postWithCsrf(agent, path, body, token) {
  return agent
    .post(path)
    .set('Origin', origin)
    .set('X-CSRF-Token', token)
    .send(body)
}

before(async () => {
  mongoServer = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongoServer.getUri()

  ;({ default: app } = await import('../src/app.js'))
  ;({ default: User } = await import('../src/models/User.js'))
  ;({ default: ItemReport } = await import('../src/models/ItemReport.js'))
  ;({ connectDatabase, disconnectDatabase } = await import('../src/config/db.js'))
  await connectDatabase()
  await User.init()
  await ItemReport.init()
})

after(async () => {
  await disconnectDatabase()
  await mongoServer?.stop()
})

test('health endpoint uses Helmet and allows the configured credentialed client origin', async () => {
  const response = await request(app)
    .get('/api/health')
    .set('Origin', origin)
    .expect(200)

  assert.equal(response.body.success, true)
  assert.equal(response.headers['access-control-allow-origin'], origin)
  assert.equal(response.headers['access-control-allow-credentials'], 'true')
  assert.equal(response.headers['x-content-type-options'], 'nosniff')
})

test('requires CSRF verification and rejects ADMIN self-registration', async () => {
  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)

  await agent.post('/api/auth/register')
    .set('Origin', origin)
    .send({ ...student, role: 'ADMIN' })
    .expect(403)

  await postWithCsrf(agent, '/api/auth/register', { ...student, role: 'ADMIN' }, csrfToken)
    .expect(400)
})

test('registers students with a hashed password and HttpOnly cookie session', async () => {
  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)

  const response = await postWithCsrf(agent, '/api/auth/register', student, csrfToken)
    .expect(201)

  assert.equal(response.body.success, true)
  assert.equal(response.body.data.user.role, 'STUDENT')
  assert.equal(response.body.data.user.email, student.email)
  assert.equal('passwordHash' in response.body.data.user, false)
  assert.equal('token' in response.body.data, false)
  assert.match(response.headers['set-cookie'].join(';'), /campusfind_session=.*HttpOnly/)
  assert.match(response.headers['set-cookie'].join(';'), /SameSite=Lax/)

  const storedUser = await User.findOne({ email: student.email }).select('+passwordHash')
  assert.notEqual(storedUser.passwordHash, student.password)
  assert.equal(await (await import('bcrypt')).default.compare(student.password, storedUser.passwordHash), true)
})

test('rejects duplicate email registration', async () => {
  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)

  const response = await postWithCsrf(agent, '/api/auth/register', student, csrfToken)
    .expect(409)

  assert.equal(response.body.success, false)
  assert.match(response.body.message, /already exists/i)
})

test('logs in, returns the authenticated profile role, and rejects bad credentials', async () => {
  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)

  await postWithCsrf(agent, '/api/auth/login', {
    email: 'unknown@example.com',
    password: 'incorrect-password',
  }, csrfToken).expect(401)

  await postWithCsrf(agent, '/api/auth/login', {
    email: student.email,
    password: 'incorrect-password',
  }, csrfToken).expect(401)

  await postWithCsrf(agent, '/api/auth/login', {
    email: student.email,
    password: student.password,
    role: 'ADMIN',
  }, csrfToken).expect(400)

  const loginResponse = await postWithCsrf(agent, '/api/auth/login', {
    email: student.email,
    password: student.password,
  }, csrfToken).expect(200)
  assert.equal(loginResponse.body.data.user.role, 'STUDENT')

  const profileResponse = await agent.get('/api/auth/me').expect(200)
  assert.equal(profileResponse.body.data.user.email, student.email)
  assert.equal(profileResponse.body.data.user.role, 'STUDENT')
})

test('returns Faculty role from the stored account profile', async () => {
  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)
  const faculty = {
    fullName: 'Faculty Member',
    email: 'faculty@example.com',
    password: 'faculty-password-456',
    role: 'FACULTY',
  }

  const response = await postWithCsrf(agent, '/api/auth/register', faculty, csrfToken).expect(201)
  assert.equal(response.body.data.user.role, 'FACULTY')
  assert.equal((await agent.get('/api/auth/me').expect(200)).body.data.user.role, 'FACULTY')
})

test('requires authentication and logout clears the client session cookie', async () => {
  await request(app).get('/api/auth/me').expect(401)

  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)
  await postWithCsrf(agent, '/api/auth/login', {
    email: student.email,
    password: student.password,
  }, csrfToken).expect(200)

  const logoutResponse = await postWithCsrf(agent, '/api/auth/logout', {}, csrfToken).expect(200)
  assert.match(logoutResponse.body.message, /stateless token remains valid until it expires/i)
  await agent.get('/api/auth/me').expect(401)
})

test('role middleware denies Student access to Admin-only actions', async () => {
  const { requireRoles } = await import('../src/middleware/authMiddleware.js')
  const middleware = requireRoles('ADMIN')

  const error = await new Promise((resolve) => {
    middleware({ authUser: { role: 'STUDENT' } }, {}, resolve)
  })

  assert.equal(error.statusCode, 403)
})


test('stores personal lost and found reports and tracks returned or handed-over status', async () => {
  const studentAgent = request.agent(app)
  const csrfToken = await getCsrfToken(studentAgent)

  await postWithCsrf(studentAgent, '/api/auth/login', {
    email: student.email,
    password: student.password,
  }, csrfToken).expect(200)

  const lostResponse = await postWithCsrf(studentAgent, '/api/items', {
    type: 'LOST',
    name: 'Black backpack',
    category: 'Bags',
    description: 'Black backpack with a small tan zipper pull.',
    location: 'Campus canteen',
    reportedAt: new Date().toISOString(),
  }, csrfToken).expect(201)

  const foundResponse = await postWithCsrf(studentAgent, '/api/items', {
    type: 'FOUND',
    name: 'Water bottle',
    category: 'Accessories',
    description: 'Pale green metal bottle found after class.',
    location: 'Block A',
  }, csrfToken).expect(201)

  assert.equal(lostResponse.body.data.report.status, 'OPEN')
  assert.equal(foundResponse.body.data.report.status, 'OPEN')

  await studentAgent
    .patch(`/api/items/${lostResponse.body.data.report.id}/status`)
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({ status: 'RETURNED' })
    .expect(200)

  await studentAgent
    .patch(`/api/items/${foundResponse.body.data.report.id}/status`)
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({ status: 'HANDED_OVER' })
    .expect(200)

  await studentAgent
    .patch(`/api/items/${lostResponse.body.data.report.id}/status`)
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({ status: 'HANDED_OVER' })
    .expect(400)

  const myReports = await studentAgent.get('/api/items/mine').expect(200)
  assert.equal(myReports.body.data.reports.length, 2)
  assert.equal(
    myReports.body.data.reports.find((report) => report.type === 'LOST').status,
    'RETURNED',
  )
  assert.equal(
    myReports.body.data.reports.find((report) => report.type === 'FOUND').status,
    'HANDED_OVER',
  )

  const facultyAgent = request.agent(app)
  const facultyCsrf = await getCsrfToken(facultyAgent)
  await postWithCsrf(facultyAgent, '/api/auth/register', {
    fullName: 'Another Faculty Member',
    email: 'another-faculty@example.com',
    password: 'faculty-password-789',
    role: 'FACULTY',
  }, facultyCsrf).expect(201)

  const otherReports = await facultyAgent.get('/api/items/mine').expect(200)
  assert.deepEqual(otherReports.body.data.reports, [])
  await facultyAgent
    .patch(`/api/items/${lostResponse.body.data.report.id}/status`)
    .set('Origin', origin)
    .set('X-CSRF-Token', facultyCsrf)
    .send({ status: 'RETURNED' })
    .expect(404)
})

test('protects item reports from requests without a signed-in session', async () => {
  await request(app).get('/api/items/mine').expect(401)
})
