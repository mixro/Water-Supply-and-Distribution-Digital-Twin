# AquaTwin: Water Supply & Distribution Digital Twin

AquaTwin is a React + Vite web application that simulates, in the browser, the day-to-day operation of an urban water
utility: treatment works, pumping stations, service reservoirs, transmission and distribution mains, district metered
areas (DMAs), leakage, energy and demand. Its headline view animates water moving from the treatment plants through the
pumps, reservoirs and pipelines to consumers, and computes the energy used per cubic metre of water delivered (kWh/m³).

> **All data is simulated.** The network is inspired by the geography of a coastal East African city supplied from an
> inland river, but every capacity, asset, tariff and reading is illustrative. This is not an official system of, or
> endorsed by, any water utility.

## Features

| Module | What it shows |
|---|---|
| **Overview** | Network status, headline figures (delivered, kWh/m³, NRW, energy cost), health of production, storage, pressure and leaks, live network, alarms that need attention, supply/demand and energy trends, DMA status, event log |
| **Network Twin** | Opens on an animated schematic, with a switch to a geographic Leaflet map (dark, streets or satellite basemap) that places assets at approximate real positions across Dar es Salaam and the Coast Region. Animated flow: droplet speed follows modelled pipe velocity and droplet count follows flow; spinning pump impellers, live tank levels, pressure halos, leak markers, asset inspector with pump overrides and leak injection; embedded energy per m³ by district |
| **Learning Center** | Ten lessons in three parts, each with objectives, worked examples, an interactive model, live readings from the twin and a four-question quiz; ten linked exercises; a searchable glossary; progress saved in the browser |
| **Simulation Center** | **Guided exercises:** predict an outcome or meet a set of goals, then check it against the simulation. **Free simulation:** 11 stackable scenarios with adjustable parameters: pumping station failure, grid power outage, trunk main burst, distribution burst, drought, heat wave, population growth, leakage reduction, pressure management (PRVs), pump refurbishment and tariff change. Runs a 24/48 h what-if (baseline vs scenario from the same state and seed, in a Web Worker) comparing kWh/m³, energy cost, delivered and unserved demand, losses, NRW, pressure, storage and alarms, with charts and key findings; or applies the scenario to the live twin |
| **Treatment Plants** | Process train, output vs capacity, turbidity / chlorine / pH against targets, availability scenarios |
| **Pumping Stations** | Pump and system curves with the live operating point, efficiency curve, pump-set condition data, AUTO/ON/OFF overrides |
| **Reservoirs & Tanks** | Animated tank gauges, inflow/outflow, time-to-empty, retention, 48 h level trends |
| **Pipeline Network** | Asset register with live flow, velocity and head loss; likelihood × consequence risk matrix; flow-balance trend |
| **Pressure & Flow** | Measured vs twin-expected DMA inflow and critical-point pressure, service-level compliance, demand scenarios |
| **Energy & kWh/m³** | System and per-station specific energy, wire-to-water efficiency, kWh/m³/100 m, stage breakdown, tariff-aware scheduling, calculator, daily ledger |
| **Leakage Detection** | Transmission flow balance, DMA residual (CUSUM-style), minimum night flow; incidents, time to detect, crew dispatch, leak simulator |
| **Demand Forecast** | Holt-Winters (weekly season) with back-test vs seasonal-naive, 90 % intervals, what-ifs; 15-year demand vs capacity planning |
| **Alarms & Events** | Active and historical alarms, severity filters, acknowledgement, event log |

## Teaching with AquaTwin

- **Students** start at `/learn`. Three right answers out of four complete a lesson, and the page remembers where to continue.
- **Teachers** can share a direct link to any lesson (`/learn/pumps`) or exercise (`/simulation?exercise=heat-wave`).
  Exercises always start at the same simulated time with the same random seed, so everyone gets the same numbers.
- Every asset and analytics page links to the lesson that explains it.
- Progress stays in the student's browser (local storage). There are no accounts and nothing is sent anywhere, so a
  teacher cannot see results centrally.

To add content, edit `src/learn/`: `catalog.js` (order, titles, page links), `lessons.jsx` (text), `models.jsx`
(interactive models), `quizzes.js`, `exercises.js` and `glossary.js`.

## Install as an app

AquaTwin is a Progressive Web App. On Android (Chrome) use **Install app** from the menu or the install prompt; on
iPhone/iPad (Safari) use **Share → Add to Home Screen**. It then opens full screen in its own window (standalone, no
browser bar), with its own icon, splash colours and shortcuts to the Learning Center, Network Twin, Simulation Center and Alarms.

- `public/manifest.webmanifest`: name, icons (incl. maskable), `display: standalone`, theme colours, shortcuts
- `public/sw.js`: caches the app shell and every build asset (listed at build time by `vite.config.js`), so the app
  starts instantly and opens offline; pages are network-first so new releases arrive on the next launch
- Safe-area padding keeps the top bar and bottom navigation clear of notches and the home indicator

## Look and feel

- Overview opens with a status line and four headline figures over a treatment-plant photo
  (`public/images/overview-plant.webp`, supplied by the project owner), then network health, the live network and alarms
- Map and pages are linked both ways: clicking any plant, station, reservoir, district or pipe on the map shows its
  description with an "Open … page" button that lands on that asset, and every asset page has "Show on map", which
  opens the Network Twin zoomed to it
- Light and dark themes with a sun/moon toggle in the top bar. The choice is remembered in the browser, the first
  visit follows the system setting, and charts, the schematic, map markers and the canvas basemap all switch with it
- Custom line-icon set for treatment works, pumps, reservoirs, districts, pipes, boreholes, leaks and sensors, used in
  the navigation, map markers, tables and card headers
- Real-time motion: scrolling SCADA ticker, count-up readouts that flash on change, sparklines in KPI tiles,
  spinning pump impellers, breathing pressure halos, rippling leak markers, staggered card entrance and a ringing
  alarm bell when alarms are unacknowledged
- Respects `prefers-reduced-motion`

Map tiles come from OpenStreetMap and Esri (dark gray canvas, world imagery and place-name reference layers). None needs an API key; they do need an internet connection.

## Engineering model

- **Hydraulics**: Hazen–Williams friction; pump operating points solved where the combined pump curve meets the system
  curve; affinity laws for variable-speed drives; reservoir mass balance.
- **Energy**: `P = ρ·g·Q·H / (η_pump·η_motor)` with efficiency falling away from the best efficiency point, plus intake
  and treatment energy per m³. Headline KPI = total kWh / m³ delivered to customers.
- **Demand**: diurnal profile × day-of-week × temperature × scenario, with noise.
- **Leakage**: pressure-dependent background leakage (FAVAD, N1 = 1.0) and orifice-type bursts (N = 0.5).
- **Control**: level-based pump staging with minimum run times and duty rotation by run hours, or tariff-aware
  scheduling that pre-fills storage off-peak.

The engine lives in `src/sim/` and has no UI dependencies.

```
src/
  sim/          network data, hydraulics, demand, engine, analytics, forecasting, React context
  learn/        lessons, interactive models, quizzes, exercises, glossary, progress
  components/   layout, charts, UI primitives, animated network map and inspector
  pages/        one file per module
  styles/       design system
```

## Run locally

Requires Node 20 or newer.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the build locally
```

## Deploy to Netlify

The repository is ready for Netlify with no extra settings:

- `netlify.toml` sets the build command (`npm run build`), publish folder (`dist`), Node 22, a single-page-app redirect
  and security/caching headers.
- `public/_redirects` repeats the SPA redirect so deep links such as `/network` work on refresh.

In Netlify choose **Add new site → Import an existing project**, pick this repository and deploy.
