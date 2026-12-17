# Aria Chat — Chatbot App with API Integration

A React + TypeScript + Vite frontend integrated with the deployed Chat Mock API (`https://mock-api-production-3d66e068.up.railway.app`).

## Features Implemented

- **Public Home Page (`/`)**: Fetches `GET /api/public/home` without authentication and renders the hero title/tagline, platform stats, feature cards, and announcements with skeleton loading and an error Retry state.
- **Login (`/login`)**: Authenticates via `POST /api/auth/login` (`candidate-<yourname>` / `password123`), stores the token in `localStorage`, and shows session-expiry notices when redirected after a `401`.
- **Protected Dashboard (`/dashboard`)**: Fetches `GET /api/dashboard` with Bearer auth, displays user details, stats, and recent activity, with loading and error Retry states.
- **Protected Chat (`/chat`)**:
  - Loads conversation history from `GET /api/messages` and caches per user in `localStorage` for instant refresh hydration.
  - Supports **live word-by-word SSE streaming** (`POST /api/chat/stream` via `fetch()` + `ReadableStream` reader) as well as **standard replies** (`POST /api/chat`) via a header toggle.
  - Shows an animated typing indicator while waiting for the reply and auto-scrolls to the newest message.
  - Handles simulated `500` errors (~20% of chat requests) with a **Retry message** button that resends without duplicating the user bubble.
  - Handles the **5th chat request `401`** (and any other `401` on protected endpoints) via a central Axios interceptor and `fetch` unauthorized handler, clearing the token and redirecting to `/login`.
  - Accessible form controls (`<label>`, `Enter` to send, `Shift+Enter` for newline, disabled button while sending or empty, focus management).
- **Responsive Layout**: Pure CSS using Flexbox and CSS Grid for mobile and desktop without external UI libraries.

## Tech Stack & Why Each Library Is Used

- `react` / `react-dom`: UI components and state management.
- `react-router-dom`: Client-side routing (`/` public; `/dashboard` and `/chat` guarded via `ProtectedRoute`).
- `axios`: HTTP client with request/response interceptors for attaching `Authorization: Bearer <token>` and handling `401` redirects centrally.
- `typescript`: Strict type safety (`no any`, interfaces for all API payloads in `src/types/api.ts`).
- `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom` (dev only): Unit tests for interceptors, route protection, and chat input behavior.

## Folder Structure

```text
src/
  api/
    apiClient.ts        # Axios instance, Bearer interceptor, 401 & ApiError normalization
    authService.ts      # POST /api/auth/login
    chatService.ts      # GET /api/messages, POST /api/chat, POST /api/chat/stream (SSE)
    dashboardService.ts # GET /api/dashboard
    publicService.ts    # GET /api/public/home
  components/
    ChatInput.tsx       # Accessible message input & send button
    ChatMessageList.tsx # Message bubbles, empty state, typing indicator, auto-scroll
    ErrorState.tsx      # Reusable error banner with Retry action
    FeatureIcon.tsx     # Inline SVG icons for features and activity types
    LoadingSkeleton.tsx # Loading skeletons for ~0.5s API responses
    Navbar.tsx          # Responsive navigation and logout action
    ProtectedRoute.tsx  # Auth guard redirecting to /login
  context/
    AuthContext.tsx     # Token/username state, login, logout, session-expired banner
  pages/
    ChatPage.tsx        # Protected chat screen with streaming + retry
    DashboardPage.tsx   # Protected user dashboard
    HomePage.tsx        # Public landing page
    LoginPage.tsx       # Login form
  styles/
    global.css          # Theme tokens, Flexbox/Grid layout, responsive rules
  types/
    api.ts              # TypeScript interfaces matching the backend contract
  utils/
    authStorage.ts      # localStorage persistence for token, username, and cached chat
  test/
    apiClient.test.ts
    ChatInput.test.tsx
    ProtectedRoute.test.tsx
    setup.ts
```

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment** (create `.env` if not present):
   ```env
   VITE_API_BASE_URL=https://mock-api-production-3d66e068.up.railway.app
   ```
3. **Run locally**:
   ```bash
   npm run dev
   ```
4. **Run tests, lint, and production build**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## Deployment & Free Hosting Options

`vercel.json` and `public/_redirects` are included so client-side routes (`/login`, `/dashboard`, `/chat`) fall back to `index.html` on page refresh. Make sure `VITE_API_BASE_URL=https://mock-api-production-3d66e068.up.railway.app` is set in your hosting provider's environment settings.

Free static hosting options that work with this Vite app (`npm run build` → `dist/`):

1. **Vercel** — Import the GitHub repo, framework preset `Vite`, output `dist` (`vercel.json` handles SPA rewrites).
2. **Netlify** — Connect the repo, build command `npm run build`, publish directory `dist` (`public/_redirects` handles SPA rewrites).
3. **Cloudflare Pages** — Connect the repo, build command `npm run build`, output directory `dist` (`public/_redirects` handles SPA rewrites).
4. **Firebase Hosting** — Run `firebase init hosting`, set public directory to `dist`, and choose single-page app rewrite (`index.html`), then `firebase deploy`.
5. **GitHub Pages** — Build with a matching Vite `base` (e.g., `/arizona-chatbot/`) and deploy `dist/` via GitHub Actions or `gh-pages` (use `HashRouter` or a `404.html` fallback for deep links).

## Trade-offs & Honest Notes

- **Token storage in `localStorage`**: Chosen for simplicity so auth survives page refreshes on a pure client-side SPA. In a production app with sensitive data, `HttpOnly` cookies would be safer against XSS.
- **Standalone `/chat` page vs. floating widget**: Chat lives on a dedicated `/chat` route linked from both the navbar and dashboard so mobile and desktop users get full-height readability; turning `ChatMessageList` + `ChatInput` into a floating drawer widget later would require minimal refactoring.
- **Test coverage**: Unit tests cover the Axios Bearer/401 interceptors, `ProtectedRoute` redirect logic, and `ChatInput` validation/keyboard handling. End-to-end streaming SSE and full page integration tests were verified manually rather than mocked in E2E.
