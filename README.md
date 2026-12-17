# Aria Chat

A chatbot app built with React, TypeScript and Vite. It talks to the deployed Chat Mock API at `https://mock-api-production-3d66e068.up.railway.app`.

## What it does

### Home (`/`)

The public landing page. It loads its content from `GET /api/public/home` without signing in: the headline and tagline, platform stats, feature cards and announcements. You'll see loading skeletons while it fetches, and a Retry button if the request fails.

### Login (`/login`)

Sign in with `candidate-<yourname>` and the password `password123`. The app calls `POST /api/auth/login` and saves the token in `localStorage`. If your session expires and you're sent back here, a notice tells you why.

### Dashboard (`/dashboard`)

Requires login. It shows your details, stats and recent activity from `GET /api/dashboard`, with its own loading and retry states.

### Chat (`/chat`)

Also requires login.

- Past messages load from `GET /api/messages`. They're cached per user in `localStorage`, so they appear right away after a refresh.
- A toggle in the header switches between two reply modes. Streaming shows the answer word by word (`POST /api/chat/stream`, read with `fetch()` and a `ReadableStream`). Standard mode returns the whole reply at once (`POST /api/chat`).
- A typing indicator shows while you wait, and the list scrolls to the newest message.
- `Enter` sends and `Shift+Enter` adds a new line. The Send button is disabled while a message is empty or sending. Form controls are labelled and focus is managed.

The layout works on both mobile and desktop. It's plain CSS with Flexbox and Grid, with no UI library.

## Handling errors

The mock API fails on purpose, so the app is built to cope with it:

- About 20% of chat requests return a `500`. A **Retry message** button resends the message without adding a second copy of your bubble.
- The 5th chat request returns a `401`. This, like any other `401` on a protected endpoint, clears the token and sends you to `/login`. An Axios interceptor handles normal requests, and a matching handler covers the streaming `fetch()` call.

## Getting started

Install the dependencies:

```bash
npm install
```

Create a `.env` file (or copy `.env.example` to `.env`) if you don't already have one:

```env
VITE_API_BASE_URL=https://mock-api-production-3d66e068.up.railway.app
```

Start the dev server:

```bash
npm run dev
```

To run the tests, linter and production build:

```bash
npm test
npm run lint
npm run build
```

## Libraries used

| Library | Why it's here |
|---|---|
| `react`, `react-dom` | UI and state |
| `react-router-dom` | Routing. `ProtectedRoute` guards `/dashboard` and `/chat` |
| `axios` | Adds the `Authorization: Bearer <token>` header and handles `401`s in one place |
| `typescript` | Type safety, with no `any`. API types live in `src/types/api.ts` |
| `vitest`, Testing Library, `jsdom` | Unit tests (development only) |

## Project structure

```text
src/
  api/
    apiClient.ts        # Axios instance, auth header, 401 and error handling
    authService.ts      # Login
    chatService.ts      # History, standard replies and streaming
    dashboardService.ts # Dashboard data
    publicService.ts    # Home page data
  components/
    ChatInput.tsx       # Message box and Send button
    ChatMessageList.tsx # Bubbles, empty state, typing indicator, auto-scroll
    ErrorState.tsx      # Error banner with Retry
    FeatureIcon.tsx     # Inline SVG icons
    LoadingSkeleton.tsx # Loading placeholders
    Navbar.tsx          # Navigation and logout
    ProtectedRoute.tsx  # Redirects signed-out users to /login
  context/
    AuthContext.tsx     # Auth state and the session-expired notice
    ThemeContext.tsx    # Light/dark theme state persisted in localStorage
  pages/
    ChatPage.tsx
    DashboardPage.tsx
    HomePage.tsx
    LoginPage.tsx
  styles/
    global.css          # Theme, layout and responsive rules
  types/
    api.ts              # API request and response types
  utils/
    authStorage.ts      # Saves the token, username and validated chat cache
  test/
    apiClient.test.ts
    ChatInput.test.tsx
    ChatPage.test.tsx
    ProtectedRoute.test.tsx
    setup.ts
    uiExperience.test.tsx
```

## Deployment

Set `VITE_API_BASE_URL` in your host's environment settings, using the same value as above. `npm run build` puts the site in `dist/`.

The repo includes `vercel.json` and `public/_redirects`, so refreshing `/login`, `/dashboard` or `/chat` doesn't give a "not found" page.

Any of these free hosts will work:

- **Vercel:** import the GitHub repo, choose the `Vite` preset and use `dist` as the output folder.
- **Netlify:** connect the repo, set the build command to `npm run build` and publish `dist`.
- **Cloudflare Pages:** connect the repo, set the build command to `npm run build` and the output folder to `dist`.
- **Firebase Hosting:** run `firebase init hosting`, choose `dist`, enable the single-page app rewrite, then run `firebase deploy`.
- **GitHub Pages:** set Vite's `base` to your repo path (for example `/arizona-chatbot/`) and deploy `dist/` with GitHub Actions or `gh-pages`. Deep links also need `HashRouter` or a `404.html` fallback.

## Trade-offs and limitations

**Token storage.** The token is kept in `localStorage` so you stay signed in after a refresh. It's simple, but any injected script could read it. For an app with sensitive data, `HttpOnly` cookies would be safer.

**Chat as a full page.** Chat has its own route, linked from the navbar and dashboard, which gives it the full screen height on phones and desktops. It could later become a floating drawer by reusing `ChatMessageList` and `ChatInput`.

**Testing.** Unit tests cover the Axios interceptors, the route guard and 401 session-expiry redirect, the chat input's validation and keyboard behaviour, chat retry/error recovery without duplicate messages, and UI/UX controls (theme toggle, password visibility, starter prompts, and formatted messages). Full live API flows against the deployed Railway mock server are verified manually.
