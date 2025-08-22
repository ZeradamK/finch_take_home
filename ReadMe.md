# Finch Task Controller — Implementation Walkthrough (one-pager)

## Stack
- **Frontend**: Is based on Next.js 14 (with an App Router), React 18, @tanstack/react-query, Tailwind-like styles plus `almeria.css`, Recharts, react-hot-toast.
- **Backend**: FastAPI, SQLModel/SQLAlchemy 2, SQLite (auto-initialized), optional Redis cache (no-op if absent).
- **Dev UX**: Next.js API proxy (`/app/api/[...path]/route.ts`) and Next rewrites ensure same-origin calls. Docker Compose optional.

---

## Project layout
```
📁 apps/
└─📁 api/
  ├─📄 app.py
  ├─📄 db.py
  ├─📄 models.py
  ├─📄 schemas.py
  ├─📁 routers/
  │ ├─📄 matters.py
  │ ├─📄 tasks.py
  │ ├─📄 status.py
  │ ├─📄 graph.py
  │ ├─📄 events.py
  │ └─📄 errors.py
  └─📁 services/
    ├─📄 dependencies.py
    ├─📄 cycle.py
    ├─📄 cache.py
    └─📄 clock.py

└─📁 web/
  ├─📁 app/
  │ ├─📄 page.tsx
  │ ├─📁 dashboard/
  │ │ └─📄 page.tsx
  │ ├─📁 matters/
  │ │ └─📁 [id]/
  │ │   └─📄 page.tsx
  │ ├─📁 api/
  │ │ └─📁 [...path]/
  │ │   └─📄 route.ts
  │ ├─📄 layout.tsx
  │ └─📄 providers.tsx
  ├─📁 components/
  │ ├─📄 GraphView.tsx
  │ ├─📄 Donut.tsx
  │ ├─📄 KpiCards.tsx
  │ ├─📄 Progress.tsx
  │ ├─📄 ActivityFeed.tsx
  │ ├─📄 AddTaskDialog.tsx
  │ ├─📄 AddDependencyDrawer.tsx
  │ ├─📄 TimelineMini.tsx
  │ └─📄 ExportButtons.tsx
  ├─📁 lib/
  │ ├─📄 api.ts
  │ └─📄 types.ts
  └─📄 next.config.js
```

## Routing arrows (high level)
```
Browser → (Next.js App Router)
  → /dashboard → apps/web/app/dashboard/page.tsx
  → /matters/:id → apps/web/app/matters/[id]/page.tsx
  → /api/* (proxy) → apps/web/app/api/[...path]/route.ts → http://localhost:8000/api/*

Backend (FastAPI)
  /api/matters/ → apps/api/routers/matters.py
  /api/matters/{id} → apps/api/routers/matters.py
  /api/matters/{id}/tasks/* → apps/api/routers/tasks.py
  /api/matters/{id}/status/ → apps/api/routers/status.py
  /api/matters/{id}/graph/ → apps/api/routers/graph.py
  /api/matters/{id}/events/ → apps/api/routers/events.py
```

---

## Running it  
    cd "C:\Users\zerish\Desktop\finch-assessment\apps\api"
    python -m venv .venv
    source .venv/Scripts/activate
    python -m pip install --upgrade pip
    pip install -r requirements.txt
    export DATABASE_URL=sqlite:///./finch.db
    uvicorn app:app --host 127.0.0.1 --port 8000 --reload


    cd "C:\Users\zerish\Desktop\finch-assessment\apps\web"
    npm install
    npm run dev