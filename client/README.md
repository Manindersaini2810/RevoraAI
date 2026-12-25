# Revora AI — Frontend Client

Frontend application for **Revora AI** (*"Turning Failed Payments into Recovered Revenue"*).

The UI reflects the controlled recovery architecture:

`AI Recovery Agent (recommends) → Policy Guardian (validates) → Recovery Executor (acts)`

Payment success is displayed only after a verified webhook status. No payment secrets or direct Razorpay calls exist in the browser.

## Project Structure

```text
client/
├── .env.example
├── index.html
├── src/
│   ├── components/
│   │   ├── dashboard/          # MetricCard, DemoButtons, lazy Recharts wrappers
│   │   ├── landing/            # CircularGallery (OGL + SVG data URIs)
│   │   ├── layout/             # AppLayout, PillNav (GSAP), DemoBanner, ProtectedRoute
│   │   ├── recovery/           # AiDecisionCard, PolicyCard, ExecutionCard, LiveRecoveryFeed
│   │   ├── ui/                 # StatusChip, Modal, Drawer, Skeleton, Empty/Error states, RevoraLogo
│   │   └── HoloCardView.tsx    # Lazy raw WebGL2 gold foil pass + static CSS fallback
│   ├── context/                # AuthContext, ThemeContext, ToastContext
│   ├── data/
│   │   └── holo-card-presets.ts
│   ├── lib/
│   │   ├── holo-card/          # geometry, shaders, renderer, engine, compose, art (.ts)
│   │   └── utils.js            # INR currency formatting, dates, CSV escaping
│   ├── pages/                  # Landing, Login, Register, Dashboard, Transactions, Customers,
│   │                           # Recoveries, RecoveryDetail, AiDecisions, Experiments, AuditLogs, Settings
│   ├── services/
│   │   ├── api.js              # Axios instance + JWT interceptor + 401 redirect + mock switch
│   │   └── mockData.js         # Deterministic seeded dataset
│   ├── App.jsx
│   ├── index.css               # Design tokens (plaster/paper/ink/gold), dark theme, motion CSS vars
│   └── main.jsx
```

## Switching from Mock Mode to the Real Backend API

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Run in **mock mode** (seeded in-browser data with simulated latency):
   ```env
   VITE_USE_MOCK=true
   VITE_API_URL=http://localhost:5000/api
   ```
3. Switch to the **real backend API**:
   ```env
   VITE_USE_MOCK=false
   VITE_API_URL=http://localhost:5000/api
   ```

When `VITE_USE_MOCK=false`, `src/services/api.js` sends requests through an Axios instance configured with `VITE_API_URL`, attaches the `Authorization: Bearer <jwt>` header from `localStorage`, and redirects to `/login` on `401` responses.

## Local Development

```bash
npm install
npm run dev
npm run build
```

## Replacing Provided Visual Components

Placeholder implementations matching the exact paths and props are wired for:

- `src/components/layout/PillNav.jsx`
- `src/lib/holo-card/{geometry,shaders,renderer,engine,compose,art}.ts`
- `src/data/holo-card-presets.ts`
- `src/components/HoloCardView.tsx`
- `src/components/landing/CircularGallery.jsx`

You can drop in your own custom source files directly at those paths while preserving the exported component props.
