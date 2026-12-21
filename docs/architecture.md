# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep React routing and view components separate from API access. Use `octofit-tracker/frontend/src/api/client.ts` for URL construction and fetch behavior, with `VITE_API_BASE_URL` as the optional override. Render activities, teams, leaderboard, and workout suggestions through the existing routes and components, and preserve loading, empty, success, and accessible error states for each capability.
- Logic tier decision: Keep Express route handlers thin by delegating behavior to explicit functions in `octofit-tracker/backend/src/services/octofitService.ts`. Preserve the existing `/api/*` contracts and convert expected invalid input or missing-resource conditions into deliberate 4xx responses through the existing error-handling path rather than allowing Mongoose cast errors or internal failures to become 500 responses.
- Data tier decision: Keep Mongoose as the only persistence layer and schema validation in the model definitions. Reuse `octofit-tracker/backend/src/config/database.ts` for connections and preserve stable, idempotent seed upserts that retain unrelated application data. When the seeded Mona fixture changes teams, remove it from the previous team's members and add it to the new team.
- Activity tracking approach: Implement `POST /api/activities` by validating the request body, confirming both referenced IDs are well formed and exist, and creating the activity with the submitted `userId` and `teamId` mapped to the `user` and `team` fields. Return computed positive `points` and an `occurredAt` timestamp through the existing 201 response. Keep `GET /api/activities` read-only and return `{ activities }`.
- Team management approach: Implement `POST /api/teams` as schema-backed creation for `name`, `mascot`, and a defaulted member array. Reject missing names with 400 and preserve submitted member IDs in the returned and listed team. Keep `GET /api/teams` read-only and return `{ teams }`.
- Leaderboard approach: Implement `GET /api/leaderboard` by aggregating activity `points` by team, sorting the totals from highest to lowest, and returning `teamName`, `totalPoints`, and a 1-based `rank` in `{ leaderboard }`. Resolve team names from their team records and use deterministic ordering for ties.
- Workout suggestions approach: Implement `GET /api/workouts/suggestions/:userEmail` by finding the exact user, deriving the suggested focus from the user's fitness goal or recent activity pattern, and selecting matching workouts. Return the first matching suggestion with a reason that explains the activity or goal match in `{ suggestions }`; return a deliberate 4xx for an unknown email.

## Test plan

Current baseline: the backend suite has 1 passing test and 8 failing tests; the frontend suite has 15 failing tests and no passing tests.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Validates the Mongoose User, Team, Activity, and Workout contracts plus stable, idempotent seed behavior.
  - The seed test should preserve the sentinel records and unrelated teams/users/activities/workouts, move Mona off any previous team, attach her to Octocats, and produce the same counts on a second seed run.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Validates `POST /api/activities`, `GET /api/activities`, `POST /api/teams`, `GET /api/teams`, `GET /api/leaderboard`, and `GET /api/workouts/suggestions/:userEmail`.
  - Activity failures should be 400 or another deliberate 4xx and must not arise from a cast error. Successful activity records must expose `user`, `team`, `type`, `minutes`, positive `points`, and `occurredAt`.
  - Team creation should return 201 for valid input and 400 for a missing name. Leaderboard totals and ranks must match the test fixture. Suggestions must match Mona's endurance pattern and Hubot's strength pattern, with an unknown email returning a 4xx.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Validates routes for `/activities`, `/teams`, `/leaderboard`, and `/workouts`, along with fetched success data, empty states, loading status announcements, API failure alerts, and the encoded Mona workout-suggestion request.
  - The workout request must resolve to `GET /api/workouts/suggestions/mona%40example.com` or the equivalent `mona@example.com` URL; no other API endpoint names are substituted by presentation components.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Confirms all Express, Mongoose, route, and service TypeScript compiles without type or import errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Confirms React, React Router, Bootstrap, API client, and component TypeScript compile, then produces the Vite build.

Use the focused data/API commands while implementing their tiers, then rerun the full backend suite and frontend suite. Finish with both build commands. The implementation is complete when the backend suite passes 9 tests, the frontend suite passes 15 tests, and both builds succeed.
