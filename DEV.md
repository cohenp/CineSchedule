# Developing CineSchedule

Use Node.js 24 and pnpm 10. Install the locked dependencies with `pnpm install --frozen-lockfile` and run `pnpm start`. The development server bundles [the browser entry point](src/browser.ts) with esbuild. Reload the browser after a frontend change. Restart the server after editing server code or the catalogue.

## Configuration

| Setting | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port for the app and API |
| `TMDB_TOKEN` | Unset | Optional TMDB read access token for movie posters |

Set these in a local `.env` file or the server environment. Without a token the app displays film titles and release years. Keep credentials out of Git.

## Data and privacy

- [Screenings](data/screenings.json) are sample data. Keep screening IDs stable when adding listings. Removing a referenced ID or changing a saved booking's time, venue, or runtime can prevent the log from loading.
- The server writes a single `data/cinemaLog.json` for all visitors. Back it up before replacing a catalogue. [Restore validation](src/server/cinemaLogPersistence.ts) reports inconsistent records rather than silently dropping them.
- On first launch, the server can import [the legacy schedule](data/schedule.json). The checked-in schedule is empty.
- Run this version locally. It has no account separation or authentication. Publishing the source code does not require hosting the HTTP server.

## Checks

| Command | Purpose |
| --- | --- |
| `pnpm build` | Compile and type-check TypeScript |
| `pnpm lint` | Check formatting, imports, and lint rules |
| `pnpm test` | Run all tests once |
| `pnpm test:watch` | Rerun tests during development |
| `pnpm test:cover` | Generate a local coverage report |

Tests that mutate data should supply temporary file paths to [startService](src/server/service.ts). The [dashboard test](test/dashboard.test.ts) demonstrates the pattern.

## Components and credits

The domain model, scheduler, persistence layer, handlers, and browser UI live under [src](src). The [HTTP framework](FRAMEWORK.md), result types, and initial server scaffolding came from UBC CPSC 210 starter materials.

The original [starter material guidance](https://github.com/cohenp/CineSchedule/blob/2de19f51883459df1eef4a8a49ec0092bbd2d3e7/DEV.md#license) asks that the repository remain private through the term and that project phase descriptions stay private.
