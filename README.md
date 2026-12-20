# CineSchedule

CineSchedule is a film discovery and cinema planning app for Vancouver. I built it because keeping up with screenings at independent theatres around the city meant checking several different websites, often just to find out what was playing on a particular evening.

The app brings those listings together in one place. You can browse upcoming films, save ones you're interested in, plan cinema visits on a calendar, and keep a record of the screenings you've attended.

Built with TypeScript, Node.js and a REST API, with 94 automated tests using Vitest.

## Features

- **Discover:** Browse upcoming screenings across Vancouver and filter by film, theatre, date, time, format, runtime and ticket price. View film details and alternative showtimes.
- **Watchlist:** Save films you're interested in without committing to a particular screening.
- **Calendar:** Plan screenings using day, week, month or custom date views. Add, remove or switch showtimes without creating overlapping bookings.
- **Ticket tracking:** Distinguish planned screenings from those you've already bought tickets for. Purchased tickets are preserved when clearing a draft schedule.
- **Schedule generation:** Select films and a date range to find a compatible set of screenings around existing bookings. Review and edit the proposed schedule before saving.
- **Cinema diary:** Confirm attendance, leave notes and revisit past cinema trips.
- **Statistics:** See monthly cinema visits, spending, theatre breakdowns and the days you most frequently go to the cinema.

## Design and implementation

The application separates the domain model, HTTP API, persistence and browser interface.

- The domain model represents films, theatres, screenings and personal schedules. Filtering and scheduling rules live here rather than in the UI.
- The REST API handles requests, validates changes and connects the frontend to the model.
- The browser interface manages discovery, the interactive calendar, watchlists and visit history. Schedule edits remain in a draft until explicitly saved.
- Personal data is stored locally in JSON. The server queues edits and writes changes to a temporary file before replacing the saved log, preserving the previous state if a write fails.

The automatic scheduler uses backtracking to find compatible showtimes. It considers films with fewer available options first and uses an earliest-finish upper bound to prune branches that cannot fit enough screenings. Manual scheduling and automatic generation share the same overlap rules, including screenings that cross midnight and screenings that begin exactly when another ends. The search remains exponential in the worst case.

Relevant code: [schedule model](src/model/schedule.ts), [calendar](src/ui/ScheduleCalander.ts), [planner](src/ui/planner.ts), [API routes](src/server/routes.ts), [persistence](src/server/persistence.ts).

## Run locally

Requires Node.js 24 and pnpm 10.

```sh
git clone https://github.com/cohenp/CineSchedule.git
cd CineSchedule
pnpm install --frozen-lockfile
pnpm start
```

Open [localhost:3000](http://localhost:3000).

The included sample catalogue contains 387 screenings of 60 films across 8 Vancouver venues, dated November 4, 2026 to February 8, 2027. These are demo listings, not live theatre schedules, and ticket links are placeholders. Since Discover only displays upcoming screenings, the catalogue will need updated dates once the sample screenings have passed.

Poster lookup is optional and can be enabled by setting `TMDB_TOKEN` in a local `.env` file. The rest of the app works without it.

This is a local, single-user application. Bookings, watchlist entries and visit history are saved in `data/cinemaLog.json`, which is excluded from Git.

## Testing

```sh
pnpm build
pnpm lint
pnpm test
```

The test suite covers filtering, scheduling, calendar navigation, visit history, validation and persistence. A [dashboard integration test](test/dashboard.test.ts) exercises the browser interface with the actual API handlers and verifies that visit data and notes survive reopening the saved log.

## Limitations and future work

The current catalogue is static, and the app does not purchase tickets or account for travel time between theatres. Live theatre listings would make it more useful for everyday planning. Supporting multiple users would also require moving beyond the current single-user JSON persistence model.

## Documentation

- [API reference](API.md)
- [Development guide](DEV.md)
- [Sample screening catalogue](data/screenings.json)
- [Tests](test/)
