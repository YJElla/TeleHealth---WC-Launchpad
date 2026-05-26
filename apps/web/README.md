# Doki Web App

Next.js frontend for the Doki patient and doctor experiences.

## Google Login

The login page uses Google Identity Services and sends the returned ID token to the backend `/auth/google` route.

The browser needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. `apps/web/next.config.mjs` reads the root `GOOGLE_OAUTH_CLIENT_ID` from `.env` and exposes only that public client id to the frontend, so the frontend and backend stay aligned.

Assigned seeded accounts:

- Doctor: `ycella@up.edu.ph`
- Patient: `yanniella552@gmail.com`
