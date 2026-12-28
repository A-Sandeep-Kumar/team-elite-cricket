# 🏏 Team Elite — Vuyyuru Cricket Tracker

A mobile-first Progressive Web App (PWA) crafted specifically for **gully cricket** — featuring dynamic weekly team shuffling, custom rule engine, real-time Firebase cloud sync across every teammate's phone, Royal Player Cards, Wagon Wheel, Bowling Radar, and live spectator scoreboards.

**Live App:** https://team-elite-a8252.web.app

---

## Key Features
- **Player-First Dynamic Teams:** Players belong to the club, not fixed teams. Shuffle teams every week, auto-balance squads, and track accurate career stats across team switches.
- **Real Gully Rules Built-In:**
  - 0-run wides & no-balls (re-bowled, toggleable per match)
  - Common / Joker player (bats at configured entry slot & bowls for both sides)
  - Wicket-keeper can bowl any over & swap anytime
  - Late / unexpected player arrivals mid-match
  - Flexible overs (adjustable mid-match)
  - Reusable **Custom Rule Engine** (create & toggle rules per match)
- **Live Sync & Offline-First Reliability:**
  - Event-sourced ball-by-ball engine with bulletproof **Undo**
  - Real-time Firebase Firestore cloud sync across every teammate's phone
  - Public live spectator view (`?live=<matchId>`) + **Live QR Code** share
  - Real-time match & notice notifications
- **Royal Dual Theme (Crystal Glass UI):**
  - **Royal Obsidian (Dark)** & **Royal Ivory (Light)** with `Cinzel` + `Plus Jakarta Sans`
- **Next-Level Stats & Match Vibes:**
  - **Royal Collector Player Cards** with photo upload, OVR rating, stat bars, badges & **PNG download**
  - **Shot-Direction Wagon Wheel** & **Bowling Radar Heatmap**
  - **Live Win Probability**, **Momentum Worm Graph**, **Auto Gully Commentary** & **Live Emoji Reactions**
  - **3D Golden Coin Toss**, **Confetti & Haptics**, **Final Over Drama Banner**
  - **Gully Hall of Fame**, **Trophy Cabinet**, **Form Streaks (🔥)**, **Team Chemistry (Dream Duos)**, **Captaincy Win %**, **VS Mode**, and **Season Wrapped**
  - **Match Poster PNG** generator (1080×1350 for WhatsApp Status / Instagram Stories)
  - **Past Matches Archive** with search, Over-by-Over log & Fall of Wickets
- **Team Management:**
  - **Notice Board** with Match Alerts, **Attendance Polls** (`IN / MAYBE / OUT` → start match directly), **Collections** & **Gully Wallet** summary
  - Optional **4-digit Scorer PIN Lock**
  - JSON Backup & Restore

---

## Local Development

```bash
npm install
npm test        # Run scoring engine unit tests
npm run build   # Type-check & build production PWA
npm run dev     # Start local dev server
```

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, `vite-plugin-pwa`, `qrcode.react`, `lucide-react`
- **Backend / Sync / Hosting:** Firebase Firestore & Firebase Hosting (Spark Free Tier)
- **Testing:** Vitest

---

*Built with pride by **Sunny (A. Sandeep Kumar)** — Team Elite, Vuyyuru.*
