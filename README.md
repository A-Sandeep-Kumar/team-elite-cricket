<div align="center">
  <img src="Assets/TEAM%20ELITE%20LOGO.jpeg" alt="Team Elite Vuyyuru Logo" width="120" style="border-radius: 50%;" />
  <h1>Team Elite — Gully Cricket Tracker PWA</h1>
  <p><strong>Production-grade, offline-first mobile PWA for real-time gully cricket scoring, custom rule engines, dynamic team analytics, and live spectator broadcasting — built to run at ₹0 infrastructure cost.</strong></p>

  <p>
    <a href="https://team-elite-a8252.web.app"><img src="https://img.shields.io/badge/Live%20Demo-team--elite--a8252.web.app-facc15?style=for-the-badge&logo=firebase&logoColor=09090b" alt="Live Demo" /></a>
    <a href="https://github.com/A-Sandeep-Kumar/team-elite-cricket/actions/workflows/ci.yml"><img src="https://github.com/A-Sandeep-Kumar/team-elite-cricket/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tests-8%2F8%20Passing-22c55e?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
    <img src="https://img.shields.io/badge/License-MIT-eab308?style=flat-square" alt="MIT License" />
  </p>
</div>

---

## Why I Built This
Standard cricket scoring apps assume fixed teams, rigid international laws, and constant 4G connectivity — which immediately break in real-world street/gully cricket.

**Team Elite** solves those exact engineering problems:
- **Weekly Shuffling Teams:** Stats are anchored to **Player IDs**, not static teams — players switch sides across matches without corrupting career stats, win percentages, or rivalries.
- **Non-Standard Match Rules:** Built-in support for **0-run extras (re-bowled wides/no-balls)**, **Common / Joker players** (batting at configurable entry slots & bowling for both sides), **wicket-keepers bowling any over**, **mid-match over adjustments**, and **late player arrivals**.
- **Deterministic Undo & Zero Corruption:** Rather than mutating fragile running counters, every delivery is recorded as an immutable `BallEvent`. Scorecards, strike rotation, partnerships, rates, and career stats are **purely derived from the event log**.
- **Offline-First + Real-Time Sync:** Works seamlessly with zero network on the ground via `localStorage` persistence and automatically syncs across every teammate's device using **Firebase Firestore** with debounced writes, origin-client echo guards, and last-write-wins timestamp resolution.

---

## Architecture

```mermaid
flowchart LR
    UI["Mobile-First React 19 PWA<br/>(Dark Obsidian / Light Ivory)"] --> Engine["Event-Sourced Scoring Engine<br/>(Pure TypeScript + Vitest)"]
    Engine --> Local["Offline-First Store<br/>(localStorage + Service Worker)"]
    UI --> Sync["Firebase Sync Layer<br/>(Debounced + Echo Guard)"]
    Sync <--> FS["Cloud Firestore<br/>(club_data & live_matches)"]
    FS --> Spectators["Live Spectator View<br/>(?live=matchId + QR Share)"]
```

---

## Key Features

| Area | Capabilities |
| :--- | :--- |
| **Live Scoring Engine** | Event-sourced ball log, bulletproof Undo, manual opener/bowler selection for both innings, accurate strike rotation, 0-run extras, mid-match over adjustments, and `+ Late Player` arrival support |
| **Custom Rule Engine** | Reusable rule library (built-in gully presets + custom user rules) snapshotted per match and displayed live to spectators |
| **Real-Time Multi-Device Sync** | Shared Firestore club sync (`club_data`), live match broadcast (`?live=<matchId>`), floating emoji reactions, in-app & PWA notifications, and QR code sharing |
| **Analytics & Visualizations** | Live win probability meter, SVG Momentum Worm Graph, Shot-Direction Wagon Wheel, Bowling Radar Heatmap, Form Streaks (`W/L/T/C`), Team Chemistry (Dream Duos), Captaincy Win %, VS Mode, and Gully Hall of Fame |
| **Media & Player Identity** | Client-side avatar compression (`220×220` JPEG for ₹0 Firestore storage), Royal Collector Player Cards, and **1080×1350 PNG Match Poster & Card downloads** generated via HTML5 Canvas |
| **Club Operations** | Notice Board with Match Alerts, **Attendance Polls** (`IN / MAYBE / OUT` → launch match setup), Collection tracking with Gully Wallet summary, optional 4-digit Scorer PIN, and JSON backup/restore |

---

## Engineering Highlights
- **Strict TypeScript (`tsc -b`)** with zero `any` leaks across domain models and pure engine modules.
- **Automated Unit Testing (`Vitest`):** Covers 0-run wides/no-balls, Common Player entry triggers, WK bowling, late arrivals, Undo state restoration, mid-match over clamping, team-shuffle career aggregation, and edge-case strike rotation (e.g., odd run on final ball of an over).
- **Resilience:** React `ErrorBoundary` recovery screen, PWA auto-updates via `vite-plugin-pwa`, and zero-cost deployment on Firebase Spark Hosting.
- **Privacy & Safety:** All sensitive artifacts (`.env*`, credentials, keys, build caches) are excluded via `.gitignore`; `firestore.rules` is tracked transparently.

---

## Project Structure

```text
src/
├── components/        # Mobile-first views, modals, SVG charts, QR & PIN lock
├── engine/
│   ├── scoringEngine.ts       # Pure event-sourced scoring & career stats engine
│   ├── scoringEngine.test.ts  # Vitest edge-case test suite
│   ├── analytics.ts           # Win prob, streaks, chemistry, Hall of Fame, Wrapped
│   └── defaults.ts            # Built-in gully rules & ID helpers
├── storage/
│   ├── db.ts                  # Offline-first localStorage & JSON backup/restore
│   └── firebaseSync.ts        # Debounced Firestore real-time sync layer
├── utils/
│   ├── image.ts               # Client-side Canvas avatar compressor
│   ├── poster.ts              # 1080x1350 Match Poster PNG generator
│   ├── playerCardPoster.ts    # 1080x1350 Royal Player Card PNG generator
│   ├── notifications.ts       # Service-worker Notification API helper
│   └── share.ts               # WhatsApp & live URL formatters
├── App.tsx                    # App shell, cloud sync orchestration & ErrorBoundary
└── types.ts                   # Domain TypeScript interfaces
```

---

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/A-Sandeep-Kumar/team-elite-cricket.git
cd team-elite-cricket

# 2. Install dependencies
npm install

# 3. Run unit tests
npm test

# 4. Run development server
npm run dev

# 5. Type-check & build production PWA
npm run build
```

---

## License
Released under the [MIT License](LICENSE).

<div align="center">
  <br />
  <sub>Built with pride by <strong>A. Sandeep Kumar (Sunny)</strong> — Team Elite, Vuyyuru</sub>
</div>
