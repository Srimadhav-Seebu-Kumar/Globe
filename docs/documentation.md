# Documentation Log

## Running status log
- 2026-03-12 21:35 GST: Reviewed repo state and loaded master plan headings as source of truth.
- 2026-03-12 21:45 GST: Created monorepo directory scaffold (`apps`, `packages`, `services`, `db`, `infra`, `docs`) and root workspace tooling.
- 2026-03-12 21:58 GST: Added shared packages (`types`, `geo`, `ui`, `config`) with strict TypeScript settings and smoke tests.
- 2026-03-12 22:10 GST: Added Next.js shells for `apps/web` and `apps/admin` plus map/admin placeholders.
- 2026-03-12 22:18 GST: Added typed API scaffold (`health`, `markets`, `parcels`, `listings`, `alerts`).
- 2026-03-12 22:25 GST: Added Python ingestion/valuation skeletons with service responsibility READMEs.
- 2026-03-12 22:33 GST: Added `db/migrations/0001_init.sql` core entity schema and indexes.
- 2026-03-12 22:36 GST: Copied master plan into `docs/worldwide_land_intelligence_codex_master_plan.md` and authored architecture/plans/implementation docs.
- 2026-03-13 00:05 GST: Replaced web placeholders with data-driven filters, MapLibre globe market layers, detail drawer, and ticker/time rail wired to API.
- 2026-03-13 00:11 GST: Replaced admin placeholders with live source health table and actionable review queue decisions.
- 2026-03-13 00:17 GST: Expanded API with seeded market/parcel/listing/alert/event data, filterable endpoints, login route, and admin mutation routes.
- 2026-03-13 00:20 GST: Added local credential file for operator login and wired auth endpoint.
- 2026-03-13 01:08 GST: Completed targeted bug/security hardening pass (auth guardrails, CORS restrictions, input validation, request-size limits, and map render race fix).
- 2026-03-13 01:42 GST: Added AWS hosting automation scaffold (Dockerfiles for web/admin/api, GitHub deploy workflows, AWS bootstrap script, and deployment runbook).
- 2026-03-13 00:38 GST: Completed second hardening sweep: route-level status mapping applied in API server, production-safe 500 error payloads, and monorepo Next tracing root configuration.
- 2026-03-13 00:45 GST: Tightened auth/session security posture (constant-time hash compare, stale login-attempt cleanup, and admin token persistence moved to sessionStorage with legacy migration).
- 2026-03-13 00:49 GST: Reworked web globe basemap rendering to include built-in landmass polygons and outlines so the globe remains visibly populated without third-party style dependencies.
- 2026-03-13 00:50 GST: Fixed production runtime packaging bug by switching shared package exports to `dist` artifacts, adding explicit workspace package build orchestration, and adjusting API build path mapping.
- 2026-03-13 01:15 GST: Applied cross-role product/security review fixes: legal-display default enforcement + parcel redaction, alert metadata hardening, pagination support, market state OR filtering, query/window debounce, timezone surfacing, and stronger HTTP headers.
- 2026-03-13 01:15 GST: Upgraded API auth/runtime posture with signed stateless bearer tokens, proxy trust guard (`APP_TRUST_PROXY`), and persistent review-decision store backed by `logs/review-decisions.json`.
- 2026-03-13 01:15 GST: Hardened deployment containers to run as non-root user (`node`) in runtime stages.
- 2026-03-13 01:22 GST: Added targeted API tests for parcel legal masking defaults, alert payload redaction, and pagination metadata behavior.
- 2026-03-13 07:43 GST: Reworked frontend API access to same-origin `/api` proxying in both `web` and `admin` to remove browser CORS coupling and make deployed routing more resilient.
- 2026-03-13 07:44 GST: Tightened frontend CSP for runtime compatibility and safety (`worker-src blob:`, `connect-src ws/wss`, dev-only `unsafe-eval`) to support MapLibre worker execution and Next dev tooling.
- 2026-03-13 07:45 GST: Hardened admin session behavior by removing localStorage session restore and forcing sign-out on `401` responses from protected admin endpoints.
- 2026-03-13 07:46 GST: Added additional API response headers (`COOP`, `CORP`, API CSP) for stricter browser isolation defaults.
- 2026-03-13 18:11 GST: Replaced coarse synthetic continent polygons in the web globe with Natural Earth land geometry (`public/data/ne_110m_land.geojson`) and tuned globe styling/visibility for proper Earth rendering.
- 2026-03-13 18:12 GST: Added globe runtime resiliency improvements (`renderWorldCopies: false`, map error listener, explicit resize handling, compact attribution control).

- 2026-03-15 14:22 GST: Upgraded `apps/web` experience with glassmorphism styling, refreshed panel hierarchy, stronger empty/loading states, manual refresh/reset controls, and market portfolio summary metrics while preserving coverage/legal-display guardrails.

- 2026-03-15 14:35 GST: Follow-up web refinement pass added functional resilience improvements: separate detail-loading state, benchmark/freshness/confidence market cards, retry action on failures, relative refresh timestamp ticker, and in-panel activity log while preserving coverage/legal-display policy behavior.

- 2026-03-15 15:05 GST: Added zoom-adaptive global price-grid intelligence on the web globe: converts benchmark $/sqm to $/sqft, aggregates by dynamic geospatial blocks, applies gray→green→yellow→red→purple spectrum, and shows per-block hover averages with sample counts.

- 2026-03-16 19:53 GST: Added root `Makefile` with `up` automation (`kill-port` + `install` + `run`) to clear listeners on a target port, install dependencies, and start the web app.
- 2026-03-16 20:14 GST: Updated `Makefile` launch flow to start both API and web services (`API_PORT` + `WEB_PORT`) and hardened port cleanup by skipping PID `0` process entries.
- 2026-03-16 20:29 GST: Replaced the web globe's fixed rectangular price blocks with a global land-only interactive surface that continuously blends rates and lifts nearby samples around the mouse cursor.
- 2026-03-16 20:49 GST: Refined the globe interaction layer by fixing the MapLibre zoom-expression constraint in uplift rendering, increasing land sample density to 1° for fuller global coverage, and replacing oversized city dots with text-first market labels + invisible hit areas.
- 2026-03-16 20:56 GST: Tuned cursor interaction footprint to city-scale maximum by reducing influence radius to 20-45km (zoom adaptive) with a hard distance cutoff.
- 2026-03-16 21:09 GST: Expanded hover/location UX by adding Natural Earth major-city labels, nearest-city hover reporting, and immediate mousemove-driven surface updates; adjusted interaction radius to a slightly larger city/metro scale (70-140km with hard cutoff).
- 2026-03-16 22:01 GST: Reworked the web globe to a stricter interactive land-only adaptive grid (no marker dots), added glyph-backed text labels for major cities/markets, removed purple from map+legend heat ramps, and tightened zoom behavior so grid density increases continuously while panning/zooming.
- 2026-03-16 22:01 GST: Added viewport-aware grid span estimation (canvas+zoom driven) so high-zoom cell size is based on visible map area instead of coarse globe bounds, improving fine-grain density at city-level views.
- 2026-03-16 22:16 GST: Upgraded the land grid to 3D extrusion rendering (Mapbox-buildings style zoom ramp) and added mouse-centered dynamic lift states so nearby land cells rise interactively on hover (deck/hexagon-style behavior).
- 2026-03-16 22:16 GST: Increased max zoom resolution and adaptive tile density to support much finer project-like tiles at deep zoom while retaining land-only masking and nearest-major-city hover context.
- 2026-03-16 22:29 GST: Reworked 3D grid color coding to be price-driven and non-saturating by deriving per-view dynamic color scores from blended avg $/sqft (percentile-clamped with market-range fallback), eliminating the all-red world effect.
- 2026-03-16 22:38 GST: Fixed false inland "No land grid cell" hover cases by adding robust nearest-cell fallback hit testing (independent of extrusion face picking), and improved hover responsiveness with a spatial index for lift/radius queries.
- 2026-03-16 23:24 GST: Updated hover interaction to strict tiered uplift behavior (center cell `100%`, surrounding rings `75%`, `50%`, `25%`) with hover-only rendering (no persistent colored grid at rest) and immediate pointer-driven updates.
- 2026-03-16 23:24 GST: Added explicit hover extrusion tier layers plus pointer-safe popup behavior (`pointer-events: none`) so hover state does not collapse while the tooltip is visible; shifted popup offset to keep hover geometry clearer around cursor.
- 2026-03-16 23:48 GST: Upgraded place-label rendering for zoomed-in readability by adding a dense Natural Earth places source (`ne_10m_populated_places_simple.geojson`) and introducing zoom-tiered symbol layers (`major`/`regional`/`local`) with population-aware sort and viewport-aligned text.
- 2026-03-16 23:48 GST: Reordered map labeling to render place names above the land grid/extrusions so labels remain visible while navigating and zooming, closer to mainstream map behavior.
- 2026-03-17 00:07 GST: Fixed coastal saw-tooth rendering by wiring the `ocean-mask` source to loaded land polygons at runtime, so ocean fill cleanly clips grid/extrusion visuals to coastline geometry.
- 2026-03-17 00:42 GST: Optimized globe rendering performance by adding a bucketed land spatial index for land-hit checks, throttling + snapshot-based grid regeneration during pan/zoom, and frame-batching hover/popup updates with redundant DOM/filter update suppression.
- 2026-03-17 01:03 GST: Patched AWS bootstrap helper script defects in `infra/aws/scripts/bootstrap.ps1` (`$GithubRepo` interpolation and command-arg binding) discovered during live provisioning.
- 2026-03-17 01:10 GST: Completed AWS hosting deployment via EC2 fallback after App Runner API returned `SubscriptionRequiredException`; pushed `globe-api|web|admin:latest` images to ECR and launched `GlobeHostedStack` instance running all three containers on host network.
- 2026-03-17 10:23 GST: Added a web globe basemap toggle for satellite mode in `apps/web/components/globe-canvas.tsx`, using Esri World Imagery plus reference transportation/place overlays to deliver a hybrid satellite view with map labels.
- 2026-03-17 10:23 GST: Refined map control behavior for the new basemap by centralizing satellite/map layer visibility switching and disabling duplicate default attribution control in favor of a single explicit compact attribution control.
- 2026-03-17 11:32 GST: Added trust/SEO production baseline in `apps/web` with metadata hardening, generated `robots.txt`/`sitemap.xml`/`manifest.webmanifest`, and new trust documentation routes (`/about`, `/methodology`, `/data-sources`, `/legal-display`) linked from the main app header.
- 2026-03-17 11:32 GST: Addressed audit data-UX inconsistencies by clarifying confidence badges (`min confidence` vs `market confidence`), normalizing grid-rate messaging to USD-equivalent units, and surfacing benchmark units as both local-currency `/sqm` and `/sqft`.
- 2026-03-17 11:32 GST: Added conversion/workflow actions directly in the web UI (request demo, add listing, report issue, save-search/parcel rollout notices), URL deep-link persistence for filters/market state, and mobile/tap map interaction fallback (`click`/`touchstart`/`touchmove`) for hover-dependent workflows.
- 2026-03-17 11:32 GST: Expanded seeded Dubai depth in `apps/api/src/data.ts` with additional parcel/listing/alert/activity records to reduce proof-of-concept thinness and better reflect live workflow density in the detail panel.
- 2026-03-17 12:20 GST: Implemented authenticated end-user workspace APIs in `apps/api` (`/v1/auth/register`, `/v1/me`, `/v1/saved-searches`, `/v1/watchlists`, `/v1/my/alerts`, `/v1/inquiries`) with file-backed persistence in `logs/user-workspace.json`, while preserving operator-only access for admin routes via role-gated auth.
- 2026-03-17 12:20 GST: Added roadmap-critical intelligence endpoints in `apps/api` for broker profiles (`/v1/brokers`), parcel compare mode (`/v1/compare`), and memo export (`/v1/export/memo`) plus role-safe server routing updates.
- 2026-03-17 12:20 GST: Upgraded `apps/web/components/land-intelligence-app.tsx` with real user auth UI, persistent save-search/save-market/save-parcel actions, watchlist-linked alerts, inquiry submission from listing cards, compare tray with memo export, broker profile display, and per-parcel/per-listing freshness+confidence visibility.
- 2026-03-17 13:55 GST: Patched production container persistence defaults in `apps/api/src/user-store.ts` and `apps/api/src/review-store.ts` to use writable `/tmp/*.json` paths when `NODE_ENV=production`, fixing `500` failures on register/write flows under non-root runtime permissions.
- 2026-03-17 14:21 GST: Refined globe pricing estimation in `apps/web/components/globe-canvas.tsx` by removing the flat global-average fallback and introducing distance-aware nearest-market interpolation (local Gaussian blend + nearest-neighbor IDW fallback) so rate values vary by exact cursor location.
- 2026-03-17 14:21 GST: Decoupled map pricing anchors from sidebar market filters in `apps/web/components/land-intelligence-app.tsx` by loading a dedicated global market set for the map layer, preventing filter-driven single-market collapse that produced repeated constant prices across large areas.
- 2026-03-17 15:59 GST: Implemented a tiered per-square-foot pricing method: map grid now prioritizes parcel/listing-derived USD-per-sqft observation points (weighted by state/confidence/freshness), then interpolates locally/regionally, and finally falls back to market benchmark anchors when local observations are sparse.
- 2026-03-17 15:59 GST: Extended map hover provenance messaging to show whether a cell is driven by observed parcel pricing or benchmark fallback, including nearest priced source label and distance for transparent fallback visibility.

## Verification log
- 2026-03-12 22:40 GST: `npm install` completed successfully (0 vulnerabilities).
- 2026-03-12 22:42 GST: `npm run lint` passed across all workspaces.
- 2026-03-12 22:43 GST: `npm run typecheck` passed across all workspaces.
- 2026-03-12 22:44 GST: `npm run test` passed across all workspaces.
- 2026-03-12 22:47 GST: `npm run build` passed across all workspaces.
- Note: Next.js emitted a non-blocking warning about multiple lockfiles and inferred workspace root from `C:\\Users\\ssk22\\package-lock.json`.
- 2026-03-13 00:31 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after functional implementation changes.
- 2026-03-13 00:36 GST: API functional checks passed for health, markets, parcels, listings, alerts, events, admin sources/reviews, and login endpoints.
- 2026-03-13 00:39 GST: Playwright UI testing became unavailable after MCP transport termination during session; command-level verification was completed.
- 2026-03-13 01:12 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after security fixes.
- 2026-03-13 01:49 GST: Re-ran `npm run lint`, `npm run test`, and `npm run build`; all passed after hosting automation files were added.
- 2026-03-13 01:50 GST: Installed AWS CLI via `pip` (`python -m awscli`) and verified command availability.
- 2026-03-13 01:50 GST: Blocking constraint: AWS programmatic credentials are not available in this environment (`Unable to locate credentials`), so actual cloud resource provisioning/deploy execution could not be completed from this session.
- 2026-03-13 00:47 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after hardening changes.
- 2026-03-13 00:49 GST: Runtime smoke checks passed for dev servers (`api`/`web`/`admin` each returned `200`, shell content checks passed, API login + authenticated admin endpoints validated).
- 2026-03-13 00:50 GST: Verified compiled API runtime via `node apps/api/dist/server.js`; `/health` and `/v1/auth/login` succeeded after shared package export fixes.
- 2026-03-13 00:50 GST: `npm audit --omit=dev` reports 0 vulnerabilities.
- 2026-03-13 01:15 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and `npm audit --omit=dev`; all passed.
- 2026-03-13 01:15 GST: Runtime API checks passed for legal-display masking (`/v1/parcels` default and inclusive modes), alert payload shape (`watchlistId` removed), pagination meta (`limit/hasMore`), and authenticated admin source access.
- 2026-03-13 01:15 GST: Runtime smoke checks passed for local dev servers (`api`/`web`/`admin` each returned `200`, web/admin shell content checks passed).
- 2026-03-13 01:22 GST: Re-ran full command stack again (`lint`, `typecheck`, `test`, `build`, `audit`) and repeated runtime smoke checks for API/web/admin plus API contract probes; all passed.
- 2026-03-13 07:47 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and `npm audit --omit=dev`; all passed after proxy/CSP/session hardening.
- 2026-03-13 07:48 GST: Runtime checks passed for same-origin API proxy routes (`/api/v1/markets`, `/api/v1/auth/login`, `/api/v1/admin/sources`) through web/admin servers.
- 2026-03-13 07:48 GST: Header verification passed for web/admin CSP directives including `worker-src 'self' blob:` and API CSP presence (`default-src 'none'`).
- 2026-03-13 07:49 GST: Observed and documented a build automation pitfall: running `test` and `build` concurrently causes Next `.next` artifact contention; serial builds are stable.
- 2026-03-13 18:13 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after globe rendering changes.
- 2026-03-13 18:14 GST: Runtime checks passed with web/admin/api listeners active and new globe land dataset served at `/data/ne_110m_land.geojson` (`features=127`).

- 2026-03-15 14:29 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after web UX refresh.
- 2026-03-15 14:32 GST: Captured updated web UI screenshot via Playwright against local `dev:web` runtime (`artifacts/web-glassmorphism.png`).

- 2026-03-15 14:40 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after follow-up web refinements.
- 2026-03-15 14:43 GST: Captured refreshed web UI screenshot via Playwright (`artifacts/web-glassmorphism-v2.png`) with local `dev:api` + `dev:web` running.

- 2026-03-15 15:12 GST: Re-ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`; all passed after global $/sqft hover-grid implementation.
- 2026-03-15 15:16 GST: Captured globe screenshot with zoom-adaptive $/sqft block overlay via Playwright (`artifacts/web-global-sqft-grid.png`).

- 2026-03-16 19:50 GST: Environment constraint noted: `make` is not installed in this session (`make` command not found), so direct target invocation could not be executed here.
- 2026-03-16 19:52 GST: Verified `Makefile` workflow commands directly (port cleanup on `4010`, `npm install`, `npm run build:packages`, `npx next dev -p 4010`); startup probe returned `HTTP 200`.
- 2026-03-16 19:53 GST: Re-ran `npm run test`; all workspaces passed after the automation file addition.
- 2026-03-16 20:11 GST: Launched API (`:4000`) and web (`:3000`) together with the updated flow and verified the failing proxy path now returns `200` for `/api/v1/markets?...`.
- 2026-03-16 20:14 GST: Re-ran `npm run test`; all workspaces passed after the dual-service launch update.
- 2026-03-16 20:24 GST: Re-ran `npm run typecheck`; all workspaces passed after the interactive land-surface implementation.
- 2026-03-16 20:25 GST: Re-ran `npm run test`; all workspaces passed after the map interaction refactor.
- 2026-03-16 20:27 GST: Re-ran `npm run build`; production builds for `api`, `web`, and `admin` completed successfully.
- 2026-03-16 20:29 GST: Browser runtime sanity check passed for `http://127.0.0.1:3000` (page load + interaction shell), with only expected non-blocking `favicon.ico` 404 in console; API proxy probe to `/api/v1/markets?limit=5` returned `200`.
- 2026-03-16 20:31 GST: Re-ran `npm run lint`; all workspaces passed.
- 2026-03-16 20:47 GST: Re-ran `npm run typecheck`; all workspaces passed after the MapLibre expression and label-layer refinements.
- 2026-03-16 20:48 GST: Browser runtime verification confirmed the map no longer reports `Map rendering degraded` for the uplift layer and market data loads (`market selector options=4`, loading overlay cleared).
- 2026-03-16 20:49 GST: Re-ran `npm run lint` and `npm run test`; all workspaces passed after the interaction/label updates.
- 2026-03-16 20:56 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after city-scale interaction radius tuning.
- 2026-03-16 21:05 GST: Runtime hover check confirmed popup appears on mouse move without delay and includes nearest-city text; major cities GeoJSON (`/data/ne_110m_populated_places_simple.json`) is loading successfully.
- 2026-03-16 21:09 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after major-city labeling and instant-hover updates.
- 2026-03-16 22:00 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after adaptive-grid and color-ramp refinements.
- 2026-03-16 22:01 GST: Playwright runtime verification passed on `http://127.0.0.1:3000`: map renders without the previous MapLibre expression error, major-city labels display as text (no city dots), hover popup appears immediately with nearest-city context, and measured grid-step decreases across zoom (`2.08 -> 0.14 -> 0.005` degrees).
- 2026-03-16 22:04 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after viewport-aware grid span and density-budget tuning.
- 2026-03-16 22:16 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after 3D extrusion + hover-lift implementation.
- 2026-03-16 22:16 GST: Playwright runtime verification passed for 3D interaction on `http://127.0.0.1:3000` (no console errors, hover popup live, and deep-zoom adaptive tile measurement observed at `Grid step: 0.00020 deg` / `Approx cell area: 5,072 sqft`).
- 2026-03-16 22:29 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after dynamic price color-scale refinement.
- 2026-03-16 22:29 GST: Playwright visual verification confirms globe tiles are now multi-hue and price-distributed (green/yellow/orange/red by avg $/sqft) instead of uniformly red at default view.
- 2026-03-16 22:38 GST: Re-ran `npm run typecheck`, `npm run lint`, and `npm run test`; all workspaces passed after hover hit-testing and responsiveness optimizations.
- 2026-03-16 22:38 GST: Playwright probe sweep found no suspicious inland false negatives (`No land grid cell` with nearby city <=120km = 0), and runtime console remained error-free.
- 2026-03-16 23:24 GST: Re-ran `npm run typecheck -w @globe/web` repeatedly during hover-tier refactor; checks passed after each iterative update (tiered lift logic, extrusion-layer changes, popup pointer behavior, and pitch adjustments).
- 2026-03-16 23:35 GST: Re-ran full workspace verification stack (`npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`); all commands passed after hover-tier and hover-only rendering updates.
- 2026-03-16 23:36 GST: Playwright runtime pass on `http://127.0.0.1:3100` confirmed neutral map at rest (no persistent colored grid), immediate hover popup updates with nearest-city text, and active hover cell boundary updates.
- 2026-03-16 23:49 GST: Verified `apps/web` checks after place-label enhancement (`npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, `npm run test -w @globe/web`); all passed.
- 2026-03-16 23:50 GST: Playwright visual pass captured post-change map snapshots at low/high zoom and London focus with additional place-name density visible at closer zoom levels.
- 2026-03-16 23:51 GST: Re-ran root `npm run typecheck` to validate monorepo-wide TS contracts after the new place-label source/layers; passed.
- 2026-03-17 00:08 GST: Verified coastline-mask update with `npm run typecheck -w @globe/web`, `npm run test -w @globe/web`, and `npm run build -w @globe/web`; all passed.
- 2026-03-17 00:08 GST: Playwright runtime check on `http://127.0.0.1:3000` confirmed ocean clipping is active with no map-console regressions (only expected `favicon.ico` 404); screenshot artifacts captured as `coastline-mask-check.png` and `coastline-hover-check.png`.
- 2026-03-17 00:44 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run test -w @globe/web`, `npm run build -w @globe/web`, and full monorepo `npm run typecheck`, `npm run test`, `npm run build`; all passed after performance optimizations.
- 2026-03-17 00:45 GST: Runtime feature pass on clean web dev server `http://127.0.0.1:3100` (isolated from stale `:3000` process) confirmed market loading, map rendering, hover popup (`Nearest city` + `Blended land rate`), market switching, and zoomed place-label visibility; console remained clean except expected `favicon.ico` 404.
- 2026-03-17 01:06 GST: AWS identity/runtime checks passed (`python -m awscli sts get-caller-identity`), ECR repositories validated (`globe-api`, `globe-web`, `globe-admin`), and Docker image push to ECR completed for all three services.
- 2026-03-17 01:13 GST: EC2 runtime verification passed on instance `i-05d8a4403c1852042` (`54.91.200.14`) with containers `globe-api|web|admin` all `Up`; public probes returned `HTTP 200` for web (`:3000`) and admin (`:3001`).
- 2026-03-17 01:14 GST: Playwright smoke checks on hosted URLs confirmed web market data loads (4 markets), hover popup shows nearest city + blended rate, and admin sign-in succeeds with configured operator credentials.
- 2026-03-17 10:23 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, `npm run test -w @globe/web`, and `npm run build -w @globe/web`; all passed after satellite-mode implementation.
- 2026-03-17 10:23 GST: Local runtime verification passed on `http://127.0.0.1:3100` with `dev:api` (`:4000`) and web dev server active: satellite toggle switches between `Satellite Mode` and `Map Mode`, Esri imagery + labels render, and attribution is shown once without duplicate controls.
- 2026-03-17 11:32 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, `npm run test -w @globe/web`, `npm run build -w @globe/web`, `npm run typecheck -w @globe/api`, and `npm run test -w @globe/api`; all passed after audit-driven UX/data/depth updates.
- 2026-03-17 11:32 GST: Local Playwright validation on `http://127.0.0.1:3100` confirmed URL-state hydration (`q/coverage/state/minConfidence/windowDays/legalDisplayOnly/marketId`), URL persistence on filter changes, tap/click-triggered map popup behavior, and benchmark/confidence label clarity.
- 2026-03-17 11:32 GST: Deployed multiple incremental batches to AWS EC2-hosted stack (`i-05d8a4403c1852042`, `54.91.200.14`) by building/pushing `globe-web` and `globe-api` images to ECR and restarting containers via SSM; deployment command IDs logged (`17573b0b-a239-4cec-8a2f-053f3a31f9fb`, `9a7ffecc-5986-4403-971c-4c056d7849b9`, `d42d44d4-cda9-494c-b9a9-cb7d97c5d462`).
- 2026-03-17 11:32 GST: Hosted runtime verification passed on `http://54.91.200.14:3000` and `/api` proxy endpoints: trust routes/SEO assets return `200`, updated UX copy is visible, and Dubai detail reflects expanded live depth (`Parcels (5)`, `Price observations (10)`, `Active alerts (3)`, `Activity log (4)`).
- 2026-03-17 12:20 GST: Re-ran full monorepo gates (`npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`); all commands passed after user workspace + compare/export/inquiry + broker profile implementation.
- 2026-03-17 12:20 GST: Handler-level functional verification passed for new feature flows (register/login, save search, save watchlist item, my-alerts derivation, compare, export memo, inquiry create/list) using direct API handler invocation with deterministic outputs.
- 2026-03-17 13:55 GST: Built/pushed incremental container images to ECR for commits `d087868` (web+api feature batch) and `f36f5ae` (API persistence fix), then rolled EC2 containers via SSM (`i-05d8a4403c1852042`) with live `globe-web` and `globe-api` restarts.
- 2026-03-17 13:55 GST: Resolved deployment blocker (`no space left on device` while pulling new images) by running Docker cleanup on host (`docker image prune -af`, `docker builder prune -af`), reclaiming ~3.2 GB before successful rollout retry.
- 2026-03-17 13:55 GST: Hosted feature validation passed on `http://54.91.200.14:3000` + `/api`: user register `201`, saved-search create `201`, watchlist create `201`, `my/alerts` linked output, compare response items (`2`), memo export filename returned, inquiry create/list success, and Playwright snapshot confirmed new UI controls (`Save market`, account auth form, parcel save buttons, `Compare mode`, broker profiles, freshness/confidence rows, inquiry actions).
- 2026-03-17 13:58 GST: Re-verified live trust/discoverability pages over public host (`/`, `/about`, `/methodology`, `/data-sources`, `/legal-display`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`); all returned `HTTP 200`.
- 2026-03-17 13:59 GST: Re-ran authenticated hosted workflow probe against `/api/v1` with a newly registered user: `register`, `me`, `saved-searches` create/list, `watchlists` create/list, `my/alerts`, `brokers`, `compare`, `export/memo`, and `inquiries` create/list all returned expected success statuses (`200/201`) with non-empty feature data.
- 2026-03-17 14:21 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, `npm run test -w @globe/web`, and `npm run build -w @globe/web`; all passed after location-aware interpolation and map-anchor loading updates.
- 2026-03-17 14:34 GST: Built and pushed `globe-web` image tags `7d62437` and `latest` to ECR (`513129860602.dkr.ecr.us-east-1.amazonaws.com/globe-web`) for the interpolation/anchor fix.
- 2026-03-17 14:34 GST: Redeployed only `globe-web` on EC2 host `i-05d8a4403c1852042` via SSM (`a9a2b736-4eff-4eaf-a51b-e7499fc0ae48`); container now runs `513129860602.dkr.ecr.us-east-1.amazonaws.com/globe-web:7d62437` and host root probe remains `HTTP 200`.
- 2026-03-17 15:59 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, `npm run test -w @globe/web`, and `npm run build -w @globe/web`; all passed after introducing observation-driven per-sqft pricing tiers and benchmark fallbacks.
- 2026-03-17 16:08 GST: Built and pushed `globe-web` image tags `ce94f05` and `latest` to ECR, then redeployed EC2 web container (`globe-web`) to image `513129860602.dkr.ecr.us-east-1.amazonaws.com/globe-web:ce94f05` via SSM (`c0ea56a8-ab97-45bb-81c0-94932469adfa`).
- 2026-03-17 16:08 GST: Resolved rollout blocker `no space left on device` during image pull by running Docker cleanup on host (`docker image prune -af`, `docker builder prune -af`) through SSM (`82fe63a1-e0c6-49d7-a09c-e5626a808aa5`), reclaiming ~3.19 GB before successful retry.
- 2026-03-17 16:08 GST: Hosted availability checks passed after rollout (`http://54.91.200.14:3000/` -> `200`, `/api/v1/markets?limit=1` -> `200`).
- 2026-03-17 16:26 GST: Restored spherical globe rendering by switching `apps/web/components/globe-canvas.tsx` style projection from `mercator` to `globe` and adding a runtime `setProjection({ type: "globe" })` safeguard on map load.
- 2026-03-17 16:49 GST: Improved hover-rise interaction reliability and smoothness in `apps/web/components/globe-canvas.tsx` by widening low-zoom hit radii, switching lift targeting to pointer-aware sampling (not only center-cell changes), reducing default/fly-to pitch for better globe-surface coverage, and adding extrusion height transitions for less rigid animation.
- 2026-03-17 16:26 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, and `npm run build -w @globe/web`; all passed after globe projection restoration.
- 2026-03-17 16:49 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, and `npm run build -w @globe/web`; all passed after hover-rise reliability/smoothing changes.
- 2026-03-17 16:33 GST: Built/pushed `globe-web` tags `7e56ec4` and `latest`, then rolled EC2 web container via SSM (`d4767b08-8535-49dd-97e0-0cb0a9b25522`) to image `513129860602.dkr.ecr.us-east-1.amazonaws.com/globe-web:7e56ec4`.
- 2026-03-17 16:33 GST: Hosted probes after rollout remained healthy (`http://54.91.200.14:3000/` -> `200`, `/api/v1/markets?limit=1` -> `200`) and Playwright screenshot verification confirmed spherical globe geometry in viewport (`live-globe-restored.png`).
- 2026-03-17 17:02 GST: Refined hover-lift responsiveness in `apps/web/components/globe-canvas.tsx` by switching hover signature tracking to near-pixel pointer movement, adding zoom-aware pointer/influence radii (smaller at high zoom for immediate local response), reducing extrusion transition duration (`36ms`), and passing pointer coordinates through the hover target to prevent rigid/quantized updates.
- 2026-03-17 17:02 GST: Improved land-cell hit reliability by replacing center-point-only land checks with multi-sample per-cell land detection, reducing false `No land grid cell` gaps where the cell center is off-land but the tile intersects land.
- 2026-03-17 17:02 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, and `npm run build -w @globe/web`; all passed after the hover/land reliability refinements.
- 2026-03-17 17:15 GST: Built/pushed `globe-web` tags `ea74050` and `latest` to ECR (`513129860602.dkr.ecr.us-east-1.amazonaws.com/globe-web`), then redeployed EC2 web container via SSM (`4fc001d8-8229-4565-8384-ff616089322c`) to image `.../globe-web:ea74050`; post-rollout root probe returned `HTTP 200`.
- 2026-03-17 17:15 GST: Playwright live interaction probe on `http://54.91.200.14:3000` (Texas market) showed high-frequency hover updates across consecutive cursor moves (`16` unique popup payloads from `18` samples, `14` land hits), confirming the hover-response reliability fix in production.
- 2026-03-17 18:04 GST: Implemented productization/trust polish pass across `apps/web`, `apps/api`, and `apps/admin`: replaced email-only demo/listing/issue flows with native intake forms and API endpoints, added intake persistence (`apps/api/src/intake-store.ts`), introduced admin intake moderation queue/actions, clarified local-vs-USD unit display in market detail + legend, added explicit confidence-model explanation, surfaced market-board discovery cards, and expanded account UX with reset-request and onboarding guidance.
- 2026-03-17 18:04 GST: Re-ran full verification gates successfully after the feature batch: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` (all workspaces passing, including updated API route/handler tests for intake + reset flows).
- 2026-03-17 18:04 GST: Built and pushed `globe-api|globe-web|globe-admin` tags `17439ae` and `latest` to ECR; initial all-service rollout failed from host disk pressure (`fa1c644d-63df-4631-ab4b-53d9414c68f4`, `no space left on device`), resolved via Docker cleanup SSM (`810b24dd-3670-4686-94ec-06e02350446b`, reclaimed ~3.2 GB), then successful redeploy retry (`4bdda159-8ef7-41eb-b977-8c85d13de7c8`) with all containers running new image tags.
- 2026-03-17 18:04 GST: Live checks passed on public host: web `http://54.91.200.14:3000/` -> `200`, admin `http://54.91.200.14:3001/` -> `200`, API proxy markets `http://54.91.200.14:3000/api/v1/markets?limit=1` -> `200`, demo intake create -> `201`, issue intake create -> `201`, register + authenticated listing intake create -> `201`; Playwright snapshots confirmed new native intake controls, market board visibility, confidence-model panel, and dual local/USD benchmark messaging.
- 2026-03-17 18:16 GST: Tuned hover extrusion behavior in `apps/web/components/globe-canvas.tsx` to prevent overgrowth at high zoom and improve responsiveness: switched from fixed per-tier heights to per-cell rate-proportional heights, expanded cursor influence radius by ~300% (`4x` spread multiplier), and added a viewport-based hard cap so hover pillars do not exceed ~20% of screen height.
- 2026-03-17 18:16 GST: Updated hover pillar color mapping to derive from per-cell `colorScore` (green -> yellow -> orange -> red), aligning raised pillar color with land-rate intensity of surrounding cells.
- 2026-03-17 18:16 GST: Re-ran `npm run typecheck -w @globe/web`, `npm run lint -w @globe/web`, and `npm run build -w @globe/web`; all passed after dynamic hover-height/color + viewport-cap changes.
- 2026-03-17 18:21 GST: Built/pushed `globe-web` tags `839aeca` and `latest` to ECR, then redeployed EC2 web container via SSM (`3f7c3576-3d91-4b7d-9fb9-43881f0b721f`) to image `513129860602.dkr.ecr.us-east-1.amazonaws.com/globe-web:839aeca`; host probe remained healthy (`http://54.91.200.14:3000/` -> `200`).
- 2026-03-17 18:21 GST: Playwright production smoke check completed on `http://54.91.200.14:3000` with no browser console errors after hover-cap/rate-lift deployment.

## 30/60/90 audit status (2026-03-17)
- First 30 days: **Mostly done** (`robots.txt`, `sitemap.xml`, methodology/source/legal pages, canonical typed model, confidence/unit clarity fixes); **not done** = trusted domain + HTTPS (still raw HTTP IP endpoint).
- Days 31-60: **Done** for scoped app features (accounts, saved searches, alerts, inquiry flow, freshness/confidence states in UI, stale/issue reporting actions, broker profile structure, parcel/listing detail behavior).
- Days 61-90: **Partially done** (compare mode, export memo, compliance-aware masking/workflows, parcel enrichment scaffolding are live); **not yet complete** = curated real verified listings launch in one market and a documented real-user pilot.
- After 90 days: **Not started in production scope** (second-market operational rollout, AI-assisted feasibility/search features beyond current heuristic UI, enterprise-grade API/data product packaging).

## Open gaps
- API currently uses seeded in-memory datasets (no persistent database binding yet).
- Review decisions are now persisted to local disk (`logs/review-decisions.json`) but not yet moved to Postgres/Redis for HA durability.
- Auth uses signed stateless bearer tokens; revocation list/session analytics are not yet centralized in Redis.
- Public trusted domain + HTTPS are not yet configured in live hosting; current production endpoint remains HTTP on instance IP.
- AWS deployment workflows are committed, but first deployment requires valid AWS API credentials (access key/secret or SSO session) and GitHub repository secrets.
- Production `npm run start -w @globe/web` and `npm run start -w @globe/admin` could not be fully smoke-automated in this session due execution policy blocking those background command patterns; dev/runtime + build verification is passing.

## Real-data ingestion: framework + first two connectors (2026-06-12)
- 2026-06-12 12:20 GST: Built the reusable ingestion framework (`F-E3-02`) in `services/ingestion`: connector contract (`fetch`/`parse`) with a shared pipeline (pull → raw snapshot + sha256 checksum → parse → normalize → QA gate → publish), idempotent re-runs (unchanged checksum ⇒ skip), retry/backoff HTTP, immutable raw artifacts with lineage manifests, and per-source health state (`data/state/health.json`).
- 2026-06-12 12:20 GST: Added the code-level source registry + licensing catalog (`F-E3-01` partial): every source declares license, mandatory attribution string, cadence, max-lag staleness threshold, coverage tier, and fallback chain; `resolve_active_source` walks the chain using recorded health and never degrades silently.
- 2026-06-12 12:20 GST: Implemented the first two real connectors: `uk-hmlr-ppd` (HM Land Registry Price Paid monthly CSV, OGL v3, monthly cadence, multi-URL fallback) and `kr-molit-land` (Korea MOLIT RTMS land-trade open API, daily cadence, requires free `MOLIT_API_KEY`; parses both EN and KR tag variants). Canonical Python models mirror `packages/types/src/domain.ts` (PriceState/FreshnessTier/ConfidenceLabel/CoverageTier/ProvenanceStamp).
- 2026-06-12 12:20 GST: QA gate (`F-E3-05` partial): required-field/price/date sanity, outlier flagging, zero-record hard fail, >5% reject-ratio dataset quarantine; hard failures block publication and leave the checksum unrecorded so fixed runs republish.
- 2026-06-12 12:20 GST: Verification — `pytest`: 28/28 passing (framework idempotency/QA-block/failure paths, both connector parsers with offline fixtures, registry integrity + fallback resolution). Live run against the real HMLR feed succeeded: 81,632 normalized England & Wales transactions published (QA: 0 rejects, ~5s end-to-end), immediate re-run correctly returned `skipped_unchanged`. MOLIT verified against fixtures only (needs a data.go.kr API key to run live).
- 2026-06-12 12:20 GST: Updated `feature-list.json` statuses (`F-E3-02`→done, `F-E3-01`/`F-E3-03`/`F-E3-05`→in_progress, `ingest.framework` module→done), added `services/ingestion/data/` to `.gitignore`, rewrote `services/ingestion/README.md` with usage + next targets.

## Global source verification sweep + registry expansion (2026-06-12)
- 2026-06-12 12:35 GST: Live-probed free land-value data endpoints across 20+ jurisdictions. Verified pullable now (HTTP 200/206 with real payloads): France DVF (full.csv.gz), Ireland PPR (PPR-ALL.zip), Taiwan PLVR (bulk zip), Singapore HDB resale (keyless JSON API), NSW Australia PSI (weekly + yearly zips), US Connecticut statewide sales (keyless Socrata JSON), NYC rolling sales (XLSX), US FHFA HPI (csv), Canada Teranet HPI (csv), Germany NRW BORIS value zones, Estonia Land Board (form UI), Italy OMI (registration), HK RVD stats, BIS global RPPI (bulk zip). Auth-walled but alive: Japan Reinfolib (401 without free key), Dubai Pulse DLD (free account). Failed/blocked from this network: Spain Catastro ATOM (000/404), Saudi SREM (timeout) — revisit.
- 2026-06-12 12:35 GST: Fixed `kr-molit-land` connector endpoint: legacy `openapi.molit.go.kr` host is retired (connection refused, verified live); switched to the unified HTTPS gateway `apis.data.go.kr/1613000/RTMSDataSvcLandTrade/getRTMSDataSvcLandTrade` (responds; returns auth error without key as expected).
- 2026-06-12 12:35 GST: Expanded the source registry from 4 → 19 entries with per-source license objects (Licence Ouverte 2.0, PSRA, Taiwan OGDL, SG ODL, NSW VG, MLIT, Dubai Pulse, dl-de 2.0, OMI, Teranet [non-commercial — flagged for legal review], Estonia, HK gov, US open) plus cadence, max-lag, coverage tier, and fallback chains (US sources chain through `us-fhfa-hpi`). Added `value_zones` source kind for official €/m² zone valuations (BORIS, OMI). All 28 tests pass; registry integrity tests cover every new entry automatically.

## Value-zone research + ingestion expansion (2026-06-16)
- 2026-06-16 12:25 GST: Researched and live-probed official land-value zone sources across 20+ jurisdictions. Added `NormalizedValueZone` silver model (`record_kind=value_zone`, `value_per_sqm`, `price_state=estimate`) and stdlib geo parsers (`geo_formats.py`: DBF + GeoJSON from ZIP).
- 2026-06-16 12:25 GST: Expanded source registry from 19 → 33 entries (+14 value-zone sources): Japan MLIT 地価公示, Taiwan MOI county stats + Taipei parcel (registered), Germany NRW/BW/BY/HE/BB/TH BORIS, Switzerland Bern/Lucerne, Netherlands WOZ (blocked bulk), Portugal VPT simulator, Czech district averages, NZ LINZ open DVR subset. Each declares license, cadence, fallback chain, and coverage tier.
- 2026-06-16 12:25 GST: Implemented 4 new live connectors: `jp-mlit-koji` (Tokyo pref GeoJSON → 2,560 official ¥/m² points), `de-nrw-boris` (NRW shapefile DBF → zonal €/m²), `tw-moi-land-stats` (22 county aggregates), `global-bis-rppi` (244 BIS quarterly index series as terminal fallback). Live runs succeeded for JP/TW/BIS; NRW connector tested offline (216MB download).
- 2026-06-16 12:25 GST: Verification — `pytest`: 35/35 passing. Live: `jp-mlit-koji` 2,560 records QA-clean; `tw-moi-land-stats` 22 counties; `global-bis-rppi` 244 series. Honest coverage note documented: no source gives every m² globally — NRW/Italy OMI are true zonally-complete where available; Japan/Taipei are official reference points/parcels; BIS is index-only fallback.

## Taipei connector + API silver overlay (2026-06-16)
- 2026-06-16 12:45 GST: Implemented `tw-taipei-land-price` connector — BIG-5 CSV via `data.taipei` resource.download API; parses parcel 公告土地現值/公告地價 (TWD/m²) with ROC→Gregorian date fix. Live: 200 records published (dev cap `TAIPEI_LAND_MAX_ROWS=200`).
- 2026-06-16 12:45 GST: Implemented `cz-csu-avg-prices` connector (fixture-tested; live fetch requires `CZ_CSU_CSV_URL` NKOD distribution).
- 2026-06-16 12:45 GST: Wired silver JSONL into API read path: `silver-store.ts` + `silver-gold.ts` + `data-layer.ts` merge ingested records with mock fixtures. Env: `GLOBE_INGEST_DATA_DIR`, `GLOBE_SILVER_MAX_RECORDS`, `GLOBE_USE_INGEST_DATA=false` to disable.
- 2026-06-16 12:45 GST: Registry expanded to 37 sources (+4 registered: Belgium CadGIS, Hong Kong RVD, Italy OMI, Taichung parcels).
- 2026-06-16 12:45 GST: Verification — ingestion `pytest`: 38/38; API tests: 15/15; `typecheck`: clean.
- 2026-06-16 13:00 GST: Updated `feature-list.json` (F-E3-04→in_progress, new `api.ingestRead` module, 25 reusable modules) and `CLAUDE.md` (ingestion read-path law + anti-duplication row).
- 2026-06-16 13:05 GST: Full Taipei ingest (`--force`, no row cap): **421,031** parcel value zones QA-clean. UK HMLR + Japan koji skipped unchanged (silver already present: ~81k transactions, 2,560 koji points).

## Global open-data expansion (2026-12-29)
- Isolated feature/global-open-data worktree from origin/main; expanded registry from 37/8 to 38/11 sources/connectors.
- Added Singapore HDB, Bogota UAECD block-value, and Connecticut OPM research adapter (commercial redistribution unconfirmed, disabled in API by default). Corrected NSW PSI license and documented gated Dubai source.
- Live HDB: 247,884 real rows, zero rejects. Bogota: 41,858 provider fragments combined into 41,823 unique accepted block-years. CT: 10,000 source rows, 7,624 accepted after non-use exclusions/deduplication and 2 missing dates rejected by QA.
- Preserved new-source grain and pricing semantics on the silver/API/web path. No synthetic parcels, no conflation of floor area and land area, no CT per-area benchmark.
- Documentation: docs/global-open-data-expansion.md. No deployment or merge.
