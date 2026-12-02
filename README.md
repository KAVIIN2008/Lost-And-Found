# CampusFind

CampusFind is a React/Vite campus lost-and-found application with an Express and MongoDB authentication API.

## Requirements

- Node.js 20.19+ (Node.js 24 LTS is supported)
- MongoDB 7.0+ running locally or a MongoDB Atlas connection string

## Configure MongoDB and the API

From the repository root:

```sh
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and set `MONGODB_URI` to your local or Atlas database URI. Replace `JWT_SECRET` with a random value of at least 32 characters. Keep `.env` private; it is ignored by Git.

Start the API:

```sh
npm run dev
```

The API listens on `http://localhost:5000`. `GET /api/health` checks server availability; MongoDB connection is required before startup completes.

## Configure and run the frontend

In another terminal:

```sh
cd client
npm install
npm run dev
```

Vite proxies `/api` requests to the local API. The frontend and API origins must match the configured `CLIENT_URL` and `PORT`.

## Authentication configuration

Environment values are documented in `server/.env.example`:

- `NODE_ENV`
- `PORT`
- `CLIENT_URL` — primary frontend origin
- `CLIENT_URLS` — optional comma-separated additional trusted frontend origins for approved Vercel previews or other frontends
- `MONGODB_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`

Public registration accepts `STUDENT` and `FACULTY`; the server rejects `ADMIN`. To provision an administrator, use the controlled `npm run create-admin` script from `server/` with `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and a 12-character-minimum `ADMIN_PASSWORD` supplied through a secure environment manager. No public admin-registration endpoint exists.

Sessions use a JWT in a `HttpOnly`, `SameSite=Lax` cookie, marked `Secure` in production. The browser does not store the auth token in localStorage. Mutating auth requests use a separate CSRF cookie/header and an origin check. Logout clears the browser cookies; a copied stateless JWT remains valid until its expiry.

## API endpoints

- `GET /api/auth/csrf` — issue a CSRF token for a browser session
- `POST /api/auth/register` — create a Student or Faculty account
- `POST /api/auth/login` — authenticate and set the session cookie
- `GET /api/auth/me` — return the authenticated profile, including role
- `POST /api/auth/logout` — clear this browser's session cookies

Auth responses use `{ success, message, data }`; errors use `{ success, message, errors? }`. The session token is delivered only as an HttpOnly cookie.

## Tests and checks

```sh
cd server && npm test
cd client && npm test
cd client && npm run build
cd client && npm run lint
```

The backend tests use `mongodb-memory-server` and do not require a separate MongoDB instance. Cloudinary image storage is intentionally deferred; no upload endpoint or image-processing dependency is included in this phase.
