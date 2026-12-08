import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import request from 'supertest'

process.env.NODE_ENV = 'test'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.CLIENT_URLS = 'http://localhost:5174'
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
const secondaryOrigin = 'http://localhost:5174'
const student = {
  fullName: 'Campus Student',
  email: 'student@example.com',
  password: 'secure-password-123',
  role: 'STUDENT',
}

async function getCsrfToken(agent, requestOrigin = origin) {
  const response = await agent.get('/api/auth/csrf').set('Origin', requestOrigin).expect(200)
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

test('CSRF verification accepts every configured origin and rejects disallowed origins and invalid tokens', async () => {
  const secondaryAgent = request.agent(app)
  const secondaryCsrfToken = await getCsrfToken(secondaryAgent, secondaryOrigin)
  await secondaryAgent
    .post('/api/auth/register')
    .set('Origin', secondaryOrigin)
    .set('X-CSRF-Token', secondaryCsrfToken)
    .send({ ...student, email: 'secondary-origin@example.com' })
    .expect(201)

  await secondaryAgent
    .post('/api/auth/register')
    .set('Origin', secondaryOrigin)
    .set('X-CSRF-Token', 'mismatched-token')
    .send({ ...student, email: 'mismatched-token@example.com' })
    .expect(403)

  await request(app)
    .post('/api/auth/register')
    .set('Origin', 'https://untrusted.example')
    .set('Cookie', 'campusfind_csrf=valid-token')
    .set('X-CSRF-Token', 'valid-token')
    .send({ ...student, email: 'untrusted-origin@example.com' })
    .expect(403)

  await request(app)
    .post('/api/auth/register')
    .set('Origin', secondaryOrigin)
    .send({ ...student, email: 'missing-token@example.com' })
    .expect(403)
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
  assert.equal((await request(app).get('/api/items?type=LOST&search=Black%20backpack').expect(200)).body.data.reports.length, 1)
  assert.equal((await request(app).get('/api/items?type=FOUND&search=Water%20bottle').expect(200)).body.data.reports.length, 1)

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

  assert.equal((await request(app).get('/api/items?type=LOST&search=Black%20backpack').expect(200)).body.data.reports.length, 0)
  assert.equal((await request(app).get('/api/items?type=FOUND&search=Water%20bottle').expect(200)).body.data.reports.length, 0)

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

test('claimed found reports cannot be reopened while handover and return statuses remain reversible', async () => {
  const ownerAgent = request.agent(app)
  const csrfToken = await getCsrfToken(ownerAgent)
  await postWithCsrf(ownerAgent, '/api/auth/register', {
    ...student,
    email: 'status-transitions@example.com',
  }, csrfToken).expect(201)

  const owner = await User.findOne({ email: 'status-transitions@example.com' })
  const found = await ItemReport.create({
    owner: owner._id,
    type: 'FOUND',
    name: 'Claimed status fixture',
    category: 'Accessories',
    description: 'A found item used to test status transitions.',
    location: 'Library',
    status: 'CLAIMED',
    claimedBy: owner._id,
    claimedAt: new Date(),
  })
  const handover = await ItemReport.create({
    owner: owner._id,
    type: 'FOUND',
    name: 'Handover status fixture',
    category: 'Accessories',
    description: 'A found item used to test handover transitions.',
    location: 'Library',
  })
  const returned = await ItemReport.create({
    owner: owner._id,
    type: 'LOST',
    name: 'Return status fixture',
    category: 'Accessories',
    description: 'A lost item used to test return transitions.',
    location: 'Library',
  })

  const updateStatus = (id, status) => ownerAgent
    .patch(`/api/items/${id}/status`)
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({ status })

  await updateStatus(handover.id, 'HANDED_OVER').expect(200)
  await updateStatus(handover.id, 'OPEN').expect(200)
  await updateStatus(returned.id, 'RETURNED').expect(200)
  await updateStatus(returned.id, 'OPEN').expect(200)

  const rejected = await updateStatus(found.id, 'OPEN').expect(409)
  assert.match(rejected.body.message, /claimed/i)
  const unchanged = await ItemReport.findById(found.id)
  assert.equal(unchanged.status, 'CLAIMED')
  assert.equal(unchanged.claimedBy.toString(), owner._id.toString())
  await updateStatus(handover.id, 'HANDED_OVER').expect(200)
  await updateStatus(returned.id, 'RETURNED').expect(200)
})

test('protects item reports from requests without a signed-in session', async () => {
  await request(app).get('/api/items/mine').expect(401)
})

test('rejects invalid item and claim ObjectIds with a clear 400 response', async () => {
  const ownerAgent = request.agent(app)
  const csrfToken = await getCsrfToken(ownerAgent)
  await postWithCsrf(ownerAgent, '/api/auth/register', {
    ...student,
    email: 'invalid-id-owner@example.com',
  }, csrfToken).expect(201)

  const created = await postWithCsrf(ownerAgent, '/api/items', {
    type: 'FOUND',
    name: 'Invalid identifier fixture',
    category: 'Accessories',
    description: 'A report used to test invalid route identifiers.',
    location: 'Student center',
  }, csrfToken).expect(201)
  const itemId = created.body.data.report.id

  const invalidItem = await ownerAgent.get('/api/items/not-an-object-id/claims').expect(400)
  assert.equal(invalidItem.body.success, false)
  assert.match(invalidItem.body.message, /item ID is invalid/i)

  await ownerAgent
    .post('/api/items/not-an-object-id/claims')
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({})
    .expect(400)

  const invalidClaim = await ownerAgent
    .patch(`/api/items/${itemId}/claims/not-an-object-id/approve`)
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({})
    .expect(400)
  assert.equal(invalidClaim.body.success, false)
  assert.match(invalidClaim.body.message, /claim request ID is invalid/i)

  await ownerAgent
    .patch(`/api/items/${itemId}/status`)
    .set('Origin', origin)
    .set('X-CSRF-Token', csrfToken)
    .send({ status: 'HANDED_OVER' })
    .expect(200)
})

test('public listings are unauthenticated, type-scoped, open-only, and omit private account fields', async () => {
  const owner = await User.findOne({ email: student.email })
  const fixtures = [
    { type: 'LOST', name: 'Public listing Alpha', category: 'Test Category', description: 'Amber notebook cover', location: 'North archive', reportedAt: new Date('2026-01-01T00:00:00Z'), status: 'OPEN' },
    { type: 'LOST', name: 'Public listing Bravo', category: 'Test Category', description: 'Cobalt zipper detail', location: 'South studio', reportedAt: new Date('2026-01-02T00:00:00Z'), status: 'OPEN' },
    { type: 'LOST', name: 'Public listing Charlie', category: 'Other Test', description: 'Jade clasp detail', location: 'East garden', reportedAt: new Date('2026-01-03T00:00:00Z'), status: 'OPEN' },
    { type: 'FOUND', name: 'Public found Delta', category: 'Test Category', description: 'Amber notebook cover', location: 'North archive', reportedAt: new Date('2026-01-04T00:00:00Z'), status: 'OPEN' },
    { type: 'LOST', name: 'Resolved public item', category: 'Test Category', description: 'No longer active', location: 'West hall', reportedAt: new Date('2026-01-05T00:00:00Z'), status: 'RETURNED' },
  ]
  await ItemReport.insertMany(fixtures.map((fixture) => ({ ...fixture, owner: owner._id })))

  const lost = await request(app).get('/api/items?type=LOST').expect(200)
  assert.equal(lost.body.success, true)
  assert.equal(lost.body.data.pagination.page, 1)
  assert.equal(lost.body.data.pagination.limit, 12)
  assert.equal(lost.body.data.pagination.total, 3)
  assert.equal(lost.body.data.pagination.totalPages, 1)
  assert.equal(lost.body.data.pagination.hasNextPage, false)
  assert.equal(lost.body.data.pagination.hasPreviousPage, false)
  assert.ok(lost.body.data.reports.every((report) => report.type === 'LOST' && report.status === 'OPEN'))
  assert.equal(lost.body.data.reports.some((report) => report.name === 'Resolved public item'), false)
  for (const report of lost.body.data.reports) {
    assert.equal('owner' in report, false)
    assert.equal('email' in report, false)
    assert.equal('passwordHash' in report, false)
    assert.equal('token' in report, false)
  }

  const found = await request(app).get('/api/items?type=FOUND').expect(200)
  assert.deepEqual(found.body.data.reports.map((report) => report.name), ['Public found Delta'])
})

test('public listing supports literal search across name, description, and location, plus category, sort, and pagination', async () => {
  const byName = await request(app)
    .get('/api/items?type=LOST&category=Test%20Category&search=Alpha')
    .expect(200)
  assert.deepEqual(byName.body.data.reports.map((report) => report.name), ['Public listing Alpha'])

  const byDescription = await request(app)
    .get('/api/items?type=LOST&search=Cobalt%20zipper')
    .expect(200)
  assert.deepEqual(byDescription.body.data.reports.map((report) => report.name), ['Public listing Bravo'])

  const byLocation = await request(app)
    .get('/api/items?type=LOST&search=East%20garden')
    .expect(200)
  assert.deepEqual(byLocation.body.data.reports.map((report) => report.name), ['Public listing Charlie'])

  const category = await request(app)
    .get('/api/items?type=LOST&category=Test%20Category&sort=oldest')
    .expect(200)
  assert.deepEqual(category.body.data.reports.map((report) => report.name), ['Public listing Alpha', 'Public listing Bravo'])

  const newest = await request(app).get('/api/items?type=LOST&sort=newest&limit=1&page=1').expect(200)
  assert.equal(newest.body.data.reports[0].name, 'Public listing Charlie')
  assert.deepEqual(newest.body.data.pagination, {
    page: 1,
    limit: 1,
    total: 3,
    totalPages: 3,
    hasNextPage: true,
    hasPreviousPage: false,
  })
  const nextPage = await request(app).get('/api/items?type=LOST&sort=newest&limit=1&page=2').expect(200)
  assert.equal(nextPage.body.data.reports[0].name, 'Public listing Bravo')
  assert.equal(nextPage.body.data.pagination.hasPreviousPage, true)
  const oldest = await request(app).get('/api/items?type=LOST&sort=oldest&limit=1').expect(200)
  assert.equal(oldest.body.data.reports[0].name, 'Public listing Alpha')

  const literalRegex = await request(app).get('/api/items?type=LOST&search=%2E%2A').expect(200)
  assert.deepEqual(literalRegex.body.data.reports, [])
})

test('public listing rejects missing, malformed, excessive, and unsupported query parameters', async () => {
  await request(app).get('/api/items').expect(400)
  await request(app).get('/api/items?type=ALL').expect(400)
  await request(app).get('/api/items?type=LOST&search=short&extra=operator').expect(400)
  await request(app).get('/api/items?type=LOST&sort=sideways').expect(400)
  await request(app).get('/api/items?type=LOST&page=0').expect(400)
  await request(app).get('/api/items?type=LOST&page=1.5').expect(400)
  await request(app).get('/api/items?type=LOST&limit=51').expect(400)
  await request(app).get(`/api/items?type=LOST&search=${'x'.repeat(101)}`).expect(400)
})


test('claim requests are owner-reviewed, approval atomically removes the item from public listings, and claimant can view it', async () => {
  const ownerAgent = request.agent(app)
  const ownerCsrf = await getCsrfToken(ownerAgent)
  await postWithCsrf(ownerAgent, '/api/auth/login', {
    email: student.email,
    password: student.password,
  }, ownerCsrf).expect(200)

  const created = await postWithCsrf(ownerAgent, '/api/items', {
    type: 'FOUND',
    name: 'Claim workflow test laptop',
    category: 'Electronics',
    description: 'Silver laptop with a blue sticker.',
    location: 'Library entrance',
  }, ownerCsrf).expect(201)
  const itemId = created.body.data.report.id

  await ownerAgent
    .post(`/api/items/${itemId}/claims`)
    .set('Origin', origin)
    .set('X-CSRF-Token', ownerCsrf)
    .send({})
    .expect(403)

  const claimantAgent = request.agent(app)
  const claimantCsrf = await getCsrfToken(claimantAgent)
  await postWithCsrf(claimantAgent, '/api/auth/register', {
    fullName: 'Claimant Student',
    email: 'claimant-workflow@example.com',
    password: 'claimant-password-123',
    role: 'STUDENT',
  }, claimantCsrf).expect(201)

  await claimantAgent
    .post(`/api/items/${itemId}/claims`)
    .set('Origin', origin)
    .set('X-CSRF-Token', claimantCsrf)
    .send({})
    .expect(201)

  await claimantAgent
    .post(`/api/items/${itemId}/claims`)
    .set('Origin', origin)
    .set('X-CSRF-Token', claimantCsrf)
    .send({})
    .expect(409)

  const received = await ownerAgent.get('/api/items/claims/received').expect(200)
  const reportWithClaim = received.body.data.reports.find((report) => report.id === itemId)
  assert.ok(reportWithClaim)
  assert.equal(reportWithClaim.claims.length, 1)
  assert.equal(reportWithClaim.claims[0].claimant.fullName, 'Claimant Student')
  const claimId = reportWithClaim.claims[0].id

  await ownerAgent
    .patch(`/api/items/${itemId}/claims/${claimId}/approve`)
    .set('Origin', origin)
    .set('X-CSRF-Token', ownerCsrf)
    .send({})
    .expect(200)

  const publicListing = await request(app)
    .get('/api/items?type=FOUND&search=Claim%20workflow%20test%20laptop')
    .expect(200)
  assert.equal(publicListing.body.data.reports.length, 0)

  const claimantItems = await claimantAgent.get('/api/items/claimed/mine').expect(200)
  assert.equal(claimantItems.body.data.reports.length, 1)
  assert.equal(claimantItems.body.data.reports[0].id, itemId)
  assert.equal(claimantItems.body.data.reports[0].status, 'CLAIMED')

  const ownerReports = await ownerAgent.get('/api/items/mine').expect(200)
  assert.equal(ownerReports.body.data.reports.find((report) => report.id === itemId).status, 'CLAIMED')
})

test('claim approval rejects competing claims atomically and allows only one concurrent approval', async () => {
  const ownerAgent = request.agent(app)
  const ownerCsrf = await getCsrfToken(ownerAgent)
  await postWithCsrf(ownerAgent, '/api/auth/register', {
    ...student,
    email: 'atomic-approval-owner@example.com',
  }, ownerCsrf).expect(201)

  const claimantAgents = []
  for (const [index, email] of ['claim-atomic-one@example.com', 'claim-atomic-two@example.com'].entries()) {
    const claimantAgent = request.agent(app)
    const claimantCsrf = await getCsrfToken(claimantAgent)
    await postWithCsrf(claimantAgent, '/api/auth/register', {
      fullName: `Atomic Claimant ${index + 1}`,
      email,
      password: `atomic-claim-password-${index + 1}`,
      role: 'STUDENT',
    }, claimantCsrf).expect(201)
    claimantAgents.push({ agent: claimantAgent, csrfToken: claimantCsrf })
  }

  const createFoundItem = (name) => postWithCsrf(ownerAgent, '/api/items', {
    type: 'FOUND',
    name,
    category: 'Accessories',
    description: 'A found item used to test competing claim approvals.',
    location: 'Student center',
  }, ownerCsrf)
  const submitClaims = async (itemId) => {
    for (const { agent, csrfToken } of claimantAgents) {
      await agent
        .post(`/api/items/${itemId}/claims`)
        .set('Origin', origin)
        .set('X-CSRF-Token', csrfToken)
        .send({})
        .expect(201)
    }

    const received = await ownerAgent.get('/api/items/claims/received').expect(200)
    return received.body.data.reports.find((report) => report.id === itemId).claims
  }

  const firstItem = await createFoundItem('Atomic claim response fixture').expect(201)
  const firstItemId = firstItem.body.data.report.id
  const firstClaims = await submitClaims(firstItemId)
  const approval = await ownerAgent
    .patch(`/api/items/${firstItemId}/claims/${firstClaims[0].id}/approve`)
    .set('Origin', origin)
    .set('X-CSRF-Token', ownerCsrf)
    .send({})
    .expect(200)

  const responseClaims = approval.body.data.report.claims
  assert.equal(responseClaims.find((claim) => claim.id === firstClaims[0].id).status, 'APPROVED')
  assert.equal(responseClaims.find((claim) => claim.id === firstClaims[1].id).status, 'REJECTED')

  const secondItem = await createFoundItem('Concurrent claim approval fixture').expect(201)
  const secondItemId = secondItem.body.data.report.id
  const secondClaims = await submitClaims(secondItemId)
  const approvalResponses = await Promise.all(secondClaims.map((claim) => ownerAgent
    .patch(`/api/items/${secondItemId}/claims/${claim.id}/approve`)
    .set('Origin', origin)
    .set('X-CSRF-Token', ownerCsrf)
    .send()))
  assert.deepEqual(approvalResponses.map(({ status }) => status).sort(), [200, 409])

  const concurrentReport = await ItemReport.findById(secondItemId)
  assert.equal(concurrentReport.claimRequests.filter(({ status }) => status === 'APPROVED').length, 1)
  assert.equal(concurrentReport.claimRequests.filter(({ status }) => status === 'REJECTED').length, 1)
  assert.equal(concurrentReport.claimRequests.some(({ status }) => status === 'PENDING'), false)
})

test('only the original reporter can review claims and rejected requests leave an item open', async () => {
  const ownerAgent = request.agent(app)
  const ownerCsrf = await getCsrfToken(ownerAgent)
  await postWithCsrf(ownerAgent, '/api/auth/login', {
    email: student.email,
    password: student.password,
  }, ownerCsrf).expect(200)

  const created = await postWithCsrf(ownerAgent, '/api/items', {
    type: 'FOUND',
    name: 'Claim rejection test umbrella',
    category: 'Accessories',
    description: 'Navy umbrella with wooden handle.',
    location: 'Sports block',
  }, ownerCsrf).expect(201)
  const itemId = created.body.data.report.id

  const claimantAgent = request.agent(app)
  const claimantCsrf = await getCsrfToken(claimantAgent)
  await postWithCsrf(claimantAgent, '/api/auth/register', {
    fullName: 'Second Claimant',
    email: 'claimant-reject@example.com',
    password: 'claimant-password-456',
    role: 'STUDENT',
  }, claimantCsrf).expect(201)

  await claimantAgent
    .post(`/api/items/${itemId}/claims`)
    .set('Origin', origin)
    .set('X-CSRF-Token', claimantCsrf)
    .send({})
    .expect(201)

  const received = await ownerAgent.get('/api/items/claims/received').expect(200)
  const claim = received.body.data.reports.find((report) => report.id === itemId).claims[0]

  await claimantAgent
    .patch(`/api/items/${itemId}/claims/${claim.id}/approve`)
    .set('Origin', origin)
    .set('X-CSRF-Token', claimantCsrf)
    .send({})
    .expect(404)

  await claimantAgent
    .patch(`/api/items/${itemId}/claims/${claim.id}/reject`)
    .set('Origin', origin)
    .set('X-CSRF-Token', claimantCsrf)
    .send({})
    .expect(404)

  await ownerAgent
    .patch(`/api/items/${itemId}/claims/${claim.id}/reject`)
    .set('Origin', origin)
    .set('X-CSRF-Token', ownerCsrf)
    .send({})
    .expect(200)

  const publicListing = await request(app)
    .get('/api/items?type=FOUND&search=Claim%20rejection%20test%20umbrella')
    .expect(200)
  assert.equal(publicListing.body.data.reports.length, 1)
  assert.equal(publicListing.body.data.reports[0].status, 'OPEN')
})


test('locks an account for three minutes after three consecutive incorrect passwords and resets after a successful login', async () => {
  const agent = request.agent(app)
  const csrfToken = await getCsrfToken(agent)
  const lockoutUser = {
    fullName: 'Lockout Test Student',
    email: 'login-lockout@example.com',
    password: 'correct-password-123',
    role: 'STUDENT',
  }

  await postWithCsrf(agent, '/api/auth/register', lockoutUser, csrfToken).expect(201)

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await postWithCsrf(agent, '/api/auth/login', {
      email: lockoutUser.email,
      password: 'incorrect-password',
    }, csrfToken).expect(401)
  }

  const thirdAttempt = await postWithCsrf(agent, '/api/auth/login', {
    email: lockoutUser.email,
    password: 'incorrect-password',
  }, csrfToken).expect(429)

  assert.match(thirdAttempt.body.message, /3 minutes/i)
  assert.ok(Number(thirdAttempt.headers['retry-after']) > 0)
  assert.ok(Number(thirdAttempt.headers['retry-after']) <= 180)

  await postWithCsrf(agent, '/api/auth/login', {
    email: lockoutUser.email,
    password: lockoutUser.password,
  }, csrfToken).expect(429)

  const storedLockedUser = await User.findOne({ email: lockoutUser.email })
    .select('+failedLoginAttempts +loginLockedUntil')
  assert.equal(storedLockedUser.failedLoginAttempts, 3)
  assert.ok(storedLockedUser.loginLockedUntil instanceof Date)
  assert.ok(storedLockedUser.loginLockedUntil.getTime() > Date.now())

  await User.updateOne(
    { _id: storedLockedUser._id },
    { $set: { loginLockedUntil: new Date(Date.now() - 1000) } },
  )

  await postWithCsrf(agent, '/api/auth/login', {
    email: lockoutUser.email,
    password: lockoutUser.password,
  }, csrfToken).expect(200)

  const resetUser = await User.findById(storedLockedUser._id)
    .select('+failedLoginAttempts +loginLockedUntil')
  assert.equal(resetUser.failedLoginAttempts, 0)
  assert.equal(resetUser.loginLockedUntil, null)
})
