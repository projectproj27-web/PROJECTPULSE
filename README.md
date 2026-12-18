# ProjectPulse — Integrated Project Monitoring System

ProjectPulse is a full-stack web-based integrated project monitoring platform built for organizations, educational institutions, IT teams, and project managers. It centralizes project tracking, weighted task progress, milestone management, issue/blocker escalation, explainable health scoring, early delay detection, team workload analytics, reporting, audit history, and an AI-assisted project assistant.

---

## Key Features

- **Role-Based Access Control (RBAC)**: Supports **Administrator**, **Project Manager**, and **Team Member** roles enforced both in the UI and via Firestore security rules (`firestore.rules`).
- **Executive Monitoring Dashboard**: Real-time KPIs and interactive Chart.js visualizations for planned vs. actual progress, task status breakdown, and team workload utilization.
- **Project Management**: Create, edit, filter, search, assign managers/members, and track project statuses (`Planning`, `Active`, `On Hold`, `At Risk`, `Delayed`, `Completed`, `Archived`).
- **Weighted Task Tracking & Kanban Board**: Manage tasks across `To Do`, `In Progress`, `Under Review`, and `Completed` stages or in table view with configurable weights (`1–10`) and completion sliders.
- **Automatic Weighted Progress Calculation**:
  $$\text{Project Progress} = \frac{\sum (\text{Task Weight} \times \text{Task Completion \%})}{\sum \text{Task Weights}}$$
- **Explainable Smart Project Health Score (0–100)**: Transparent scoring across task completion, deadline adherence, milestone progress, open/critical issues, and task dependencies, with explicit indicator breakdowns and score reasons.
- **Early Delay Detection Engine**: Distinguishes **Confirmed Delays** (overdue projects, tasks, milestones) from **Detected Risks** (approaching deadlines with low progress, schedule lag, incomplete dependencies, escalated blockers).
- **Milestones & Project Calendar**: Milestone tracking with overdue flags and an interactive monthly calendar view filtering Projects, Tasks, and Milestones.
- **Issues & Blockers**: Report, assign, escalate, and resolve blockers with severity tracking (`Low`, `Medium`, `High`, `Critical`).
- **Team Workload Analysis**: Monitors active task count, estimated hours, overdue items, and utilization against configurable overload thresholds.
- **Reports & Exports**: Generate Project Health, Task, Overdue, Milestone, Issue, and Workload reports with formula-safe CSV export and print-ready PDF layout.
- **Audit & Activity History**: Append-only immutable audit log tracking project, task, milestone, issue, settings, and role updates.
- **Project Assistant**: Server-side AI assistant (`/api/ai/assist`) powered by `@google/genai` with a structured workspace-query fallback when no API key is configured.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Chart.js (`react-chartjs-2`), Lucide React, `date-fns`
- **Backend**: Node.js, Express, TypeScript (`tsx`), Zod, Helmet, `express-rate-limit`
- **Database & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore with hardened security rules (`firestore.rules`, `firebase-blueprint.json`)
- **AI Integration**: `@google/genai` (server-side only via `/api/ai/assist`)

---

## Project Structure

```text
├── server.ts                    # Express server, Helmet, rate limiting, /api/ai/assist, Vite middleware
├── firestore.rules              # Role-based Firestore security rules
├── firebase-blueprint.json      # Data model and collection blueprint
├── firebase-applet-config.json  # Firebase project client configuration
├── index.html                   # App entry point & typography links
├── package.json                 # Dependencies and scripts
├── .env.example                 # Environment variable template
└── src/
    ├── App.tsx                  # Route definitions & auth guards
    ├── index.css                # Tailwind v4 theme & print styles
    ├── types/models.ts          # Domain TypeScript interfaces
    ├── lib/
    │   ├── firebase.ts          # Firebase SDK initialization & error handling
    │   └── analytics.ts         # Weighted progress, health score, delay & workload engines, CSV export
    ├── contexts/
    │   ├── AuthContext.tsx      # Auth state, Google sign-in, profile sync
    │   └── DataContext.tsx      # Authorized workspace data & derived analytics
    ├── services/
    │   └── firestoreService.ts  # Firestore CRUD, notifications, audit logs, sample workspace seed
    ├── components/
    │   ├── Layout.tsx           # Sidebar navigation, header search, notifications, profile menu
    │   ├── AiAssistantDrawer.tsx# Slide-over Project Assistant UI
    │   ├── Modal.tsx            # Reusable accessible modal
    │   ├── StatusText.tsx       # Semantic status & progress indicators
    │   └── ErrorBoundary.tsx    # Runtime error boundary
    └── pages/                   # Dashboard, Projects, ProjectDetails, Tasks, Milestones, Issues,
                                 # Calendar, Team, Notifications, Reports, Activity, Profile, Settings, Admin, Login
```

---

## Getting Started

### 1. Prerequisites

- Node.js 20+
- A Firebase project with **Authentication (Google provider)** and **Cloud Firestore** enabled

### 2. Installation

```bash
npm install
```

### 3. Environment Variables

Copy `.env.example` to `.env` and configure any optional server variables:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Server-side Gemini API key for AI synthesis in `/api/ai/assist`. If omitted, the assistant automatically uses the built-in structured query fallback. |
| `APP_URL` | Optional | Public URL where the application is hosted. |
| `PORT` | Optional | Server port (defaults to `3000`). |

### 4. Run Locally

```bash
npm run dev
```

The app and API server run together on `http://localhost:3000`.

### 5. Build for Production

```bash
npm run build
npm run lint
npm start
```

---

## Security & Access Control

- **Authentication**: Verified Google sign-in via Firebase Auth.
- **Data Isolation**: Private user records (`/users/{uid}`) are separated from the public team directory (`/directory/{uid}`).
- **Server-Side Secrets**: `GEMINI_API_KEY` is accessed strictly inside `server.ts` and never exposed to client bundles.
- **HTTP Hardening**: Express configures Helmet security headers, JSON body limits, Zod request validation, and API rate limiting.
- **CSV Safety**: Exported spreadsheets neutralize formula-injection prefixes (`=`, `+`, `-`, `@`).

---

## Connecting to GitHub

1. Ensure `README.md` and `.gitignore` are present in the repository root (already included).
2. Click the **GitHub** integration button in AI Studio (or run `git init`, add your remote repository, commit, and push).
3. Never commit `.env` files containing real API keys—only commit `.env.example`.

---

## Deploying to Vercel

1. Import your GitHub repository in **Vercel** (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. Add `GEMINI_API_KEY` (optional, for AI Project Assistant) in **Vercel -> Project Settings -> Environment Variables**.
3. **Authorize your Vercel domain in Firebase Authentication** (required so Google Sign-In is not denied):
   - Open [Firebase Console -> Authentication -> Settings -> Authorized domains](https://console.firebase.google.com/project/gen-lang-client-0907486244/authentication/settings).
   - Click **Add domain** and add your Vercel domain (e.g. `your-app.vercel.app`) plus any custom domain.
4. `vercel.json` and `api/ai/assist.ts` are included so SPA routes and the AI assistant endpoint work on Vercel automatically.

