# TriageGuard Frontend — IoT Security Operations Centre

Agentless IoT Security Operations Centre (SOC) dashboard for monitoring and protecting connected healthcare devices (**CODEFORT 2027 — PS-2**).

> **"Rank by real risk, then act only as far as safety allows."**

## Architecture

- **Framework**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS with centralized enterprise SOC dark-navy design tokens (`#080E19` / `#111C2D` / `#24344A`)
- **State**: Zustand stores (`deviceStore`, `incidentStore`, `dashboardStore`, `systemStore`)
- **Charts**: Recharts (`TrafficChart`, `DeviceStatusChart`, `RiskDistribution`, CUSUM Drift Monitoring)
- **Icons**: Lucide React
- **Service Layer**: Cleanly separated `mock` and `api` modes via `VITE_DATA_MODE`

## Running Locally

```bash
npm install
npm run dev
```

## Production Build & Typecheck

```bash
npm run lint
npm run build
```

## Environment Variables (`.env`)

```env
VITE_DATA_MODE=mock
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000/ws/stream
```

When `VITE_DATA_MODE=api`, the frontend expects:
- `GET /devices`
- `GET /incidents`
- `GET /incidents/{id}`
- `POST /playbooks/execute`
- `POST /rollback`
- `GET /audit-logs`
- `WS /ws/stream`
