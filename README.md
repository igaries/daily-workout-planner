# Daily Workout Planner

Single-user, mobile-first workout planner (v2.0): pick one or two body parts on a recovery-shaded body map, get a randomized routine filtered by gym equipment, log sets with rest/hold/voice countdowns, run an interval timer or CrossFit WOD, review progress with Coach notes, and sync history via Excel/CSV (SharePoint when a connector is injected).

## Stack

- React 19 + TypeScript (strict)
- Vite (static SPA)
- Tailwind CSS 4
- TanStack Query, date-fns 4, lucide-react, sonner, SheetJS (xlsx)

## Scripts

```bash
npm install
npm run dev
npm run build
npm run preview
node scripts/acceptance.mjs
```

## Data

- Local cache: `localStorage` key `daily-workout-planner-v2`
- Gym photos: IndexedDB (device only)
- SharePoint: optional — inject `window.__DWP_SHAREPOINT__` with list CRUD helpers (see `src/lib/sharepoint.ts`). Without it the app runs in offline mode.

## Spec

Implements Technical Specification v2.0 (November 29, 2026): Recovery stretches, dual body-part selection, holds, rest voice countdown, WODs, My gym equipment filter, Coach notes, Progress dashboard, Settings themes, Excel/CSV with reps/minutes/score.
