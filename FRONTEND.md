# WhatsApp Automation Frontend

Angular 22 dashboard for authenticating as an admin, linking a WhatsApp account via QR code, viewing chats and message history, and exchanging real-time messages through the Node.js backend.

## Tech Stack

- **Framework:** Angular (`^22.3.0`) with standalone components and Signals
- **SSR:** `@angular/ssr` (`^22.3.2`) + Express (`^5.1.0`)
- **Real-Time:** `socket.io-client` (`^4.8.4`)
- **Reactive Utilities:** RxJS (`~7.8.0`)
- **Testing & Formatting:** Vitest (`^5.0.0`), `jsdom` (`^31.0.0`), Prettier (`^3.8.1`)
- **Language:** TypeScript (`~6.0.2`)

> Note: The Angular workspace root lives at `frontend/frontend/` (where `package.json`, `angular.json`, and `src/` are located).

## Project Structure

```text
frontend/frontend/
├── public/
│   └── favicon.ico
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── guards/
│   │   │   │   └── auth.guards.ts        # Protects /dashboard; redirects to /login
│   │   │   ├── interceptors/
│   │   │   │   └── auth.interceptor.ts   # Attaches Bearer JWT (skips /auth/login)
│   │   │   ├── models/
│   │   │   │   └── whatsapp.model.ts     # LoginResponse, WhatsAppStatus, Chat, Message, Member
│   │   │   └── services/
│   │   │       ├── api.ts                # Legacy/unused combined API + socket service
│   │   │       ├── auth.service.ts       # Signal auth state + SSR-safe localStorage
│   │   │       ├── socket.service.ts     # Authenticated Socket.IO client wrapper
│   │   │       └── whatsapp.service.ts   # Typed REST calls for WhatsApp & chats
│   │   ├── pages/
│   │   │   ├── dashboard/                # Status, QR modal, chat list, message view
│   │   │   └── login/                    # Reactive login form
│   │   ├── app.config.ts                 # HttpClient interceptor, router, hydration
│   │   ├── app.config.server.ts
│   │   ├── app.routes.ts                 # Client routes
│   │   ├── app.routes.server.ts          # SSR render mode configuration
│   │   └── app.ts
│   ├── environments/
│   │   └── environment.ts                # apiUrl and socketUrl
│   ├── index.html
│   ├── main.ts
│   ├── main.server.ts
│   ├── server.ts                         # Express SSR server entry
│   └── styles.css
├── angular.json
├── package.json
└── tsconfig.json
```

## Configuration

API and WebSocket URLs are defined in `src/environments/environment.ts`:

```ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  socketUrl: 'http://localhost:3000'
};
```

Make sure the backend `CLIENT_URL` allows the frontend origin (default `http://localhost:4200`).

## Scripts

Run these commands from `frontend/frontend/`:

```bash
npm install                # Install dependencies
npm start                  # Dev server (`ng serve`) at http://localhost:4200/
npm run build              # Production build into dist/
npm run watch              # Development build in watch mode
npm test                   # Unit tests via Vitest (`ng test`)
npm run serve:ssr:frontend # Serve built SSR app (`node dist/frontend/server/server.mjs`)
```

## Routing & SSR

Client routes (`src/app/app.routes.ts`):

| Path | Component | Guard | Notes |
| --- | --- | --- | --- |
| `/login` | `LoginComponent` | None | Lazy-loaded |
| `/dashboard` | `DashboardComponent` | `authGuard` | Lazy-loaded; redirects to `/login` when unauthenticated |
| `/` | — | — | Redirects to `/dashboard` |
| `**` | — | — | Redirects to `/dashboard` |

`src/app/app.routes.server.ts` currently uses `RenderMode.Prerender` for `**`.

## Core Services & Auth Flow

1. **`AuthService`** (`src/app/core/services/auth.service.ts`)
   - Exposes `token` and `isAuthenticated` signals.
   - Reads/writes `localStorage.getItem('token')` only in the browser (`isPlatformBrowser`), preventing SSR crashes.
   - `login(email, password)` calls `POST /api/auth/login`, stores the JWT, and updates signals.
   - `logout()` clears the token from storage and resets signals.

2. **`authInterceptor`** (`src/app/core/interceptors/auth.interceptor.ts`)
   - Clones outgoing requests with `Authorization: Bearer <token>` when a token is present, skipping `/auth/login`.

3. **`authGuard`** (`src/app/core/guards/auth.guards.ts`)
   - Checks `AuthService.isAuthenticated()` and returns a redirect `UrlTree` to `/login` if false.

4. **`WhatsAppService`** (`src/app/core/services/whatsapp.service.ts`)
   - `getStatus()` → `GET /api/whatsapp/status`
   - `connect()` → `POST /api/whatsapp/connect`
   - `getQR()` → `GET /api/whatsapp/qr`
   - `getChats()` → `GET /api/chats`
   - `getMessages(chatId)` → `GET /api/chats/:chatId/messages` (URL-encodes `chatId`)
   - `sendMessage(chatId, body)` → `POST /api/chats/:chatId/messages`
   - `getMembers()` → `GET /api/members`
   - `retryWelcome(memberId)` → `POST /api/members/:id/retry-welcome`

5. **`SocketService`** (`src/app/core/services/socket.service.ts`)
   - Connects to `environment.socketUrl` with `auth: { token }` and transports `['websocket', 'polling']`.
   - Provides `connect()`, typed `on<T>(event, callback)`, and `disconnect()`.

## Pages

### Login (`src/app/pages/login/`)
- Reactive form with `email` (defaulted to `admin@example.com`, required + email validator) and `password` (required).
- Shows loading state and an error message on failed login, then navigates to `/dashboard` on success.

### Dashboard (`src/app/pages/dashboard/`)
- Signals: `activeTab` (`'chats' | 'members'`), `status`, `chats`, `messages`, `members`, `selectedChat`, `selectedMember`, `messageText`, `qrCode`, `loading`, `connected`, `error`, `memberError`, `retryingMemberId`, `qrDialogOpen`.
- On init: loads current WhatsApp status, chats, and members; connects Socket.IO; and subscribes to:
  - `whatsapp:qr` — updates `qrCode` and sets status to `SCAN_QR` when non-null
  - `whatsapp:status` — updates `status`, `connected`, and clears `qrCode` when `CONNECTED`
  - `message:new` — appends to active chat (deduplicated by `messageId`) and reloads chats
  - `chat:update` — reloads chats
  - `member:new` / `member:update` — inserts or updates gym member registrations in real time
- Sidebar provides **Chats** and **Members** tabs; the **Members** view displays registration fields, date of birth, preferred trial slot, welcome delivery status, and referral codes/progress for paid members.
- Incoming replies matching the advertised trial slots are stored on the member and appear in the member details.
- New leads receive the immediate registration welcome/enquiry confirmation and scheduled day-1/day-3 follow-ups until marked paid. Paid-member details let the admin set an expiry date for its 7-day reminder; lead details show follow-up and owner-alert delivery status.
- The **Announcements** dialog previews the current paid-member audience, requires confirmation, queues messages with randomized 5–15 second delays, and shows/cancels pending campaigns. It enforces 50 daily send attempts; audiences above 50 require confirmation and continue over multiple days.
- Supports opening the QR dialog (`generateQR()` → `POST /api/whatsapp/connect`), selecting a chat (`openChat()`), sending messages (`sendMessage()`, restores draft on error), and logging out (`logout()`).
- Disconnects the socket in `ngOnDestroy()`.

## Notes & Potential Improvements

- `src/app/core/services/api.ts` is an unused legacy service duplicating functionality now split across `AuthService`, `WhatsAppService`, and `SocketService`.
- In `DashboardComponent.ngOnInit()`, the `whatsapp:qr` listener sets `status` to `'SCAN_QR'` unconditionally even when the backend emits `null` (e.g., on disconnect or connection). Checking `if (qr)` before setting `'SCAN_QR'` avoids overwriting status temporarily.
- `WhatsAppService` does not yet include a method for `POST /api/whatsapp/disconnect`.
- Adding a production environment file (e.g., `environment.prod.ts`) will simplify deploying beyond `localhost`.
- With `RenderMode.Prerender`, server-side rendering sees no `localStorage` token and treats `/dashboard` as unauthenticated until client hydration runs.
