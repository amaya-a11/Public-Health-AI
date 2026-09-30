# PublicHealth-AI Frontend

React 18 + Vite web app with two interfaces: a clean top-navigation app for users (Home, Ask, History,
Saved, Plans, Profile) and an admin console (assistant with agent flow, knowledge base, evidence explorer,
analytics, Responsible AI, system status, admin panel). Light and dark theme. See the
[main README](../README.md) for the full project.

## Quick start

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 with the backend running on http://localhost:8000.
Build for production with `npm run build` (output in `dist/`).

## Layout

| Folder | Contents |
|---|---|
| `src/pages/` | User pages (`UserHome`, `UserAssistant`, `SearchHistory`, `SavedAnswers`, `UserPlans`, `UserProfile`), admin pages, landing, login and register |
| `src/components/` | Layouts (`UserLayout`, `DashboardLayout`), answer rendering, protocol trace, NLP analysis, theme toggle, password field |
| `src/services/api.js` | All backend calls, login state and role helpers |
| `src/theme.js` | Light/dark theme, saved per browser |
