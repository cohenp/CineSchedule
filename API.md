# CineSchedule API

The local server at `http://localhost:3000` serves the frontend and the [JSON routes](src/server/routes.ts). See the [client types](src/client/apiTypes.ts) for response fields. Times are minutes after midnight in Vancouver, runtimes are minutes, and prices are Canadian cents.

## Try a schedule

With the sample catalogue, screening `181` is the 2 pm showing of *Paris, Texas* on January 1, 2027. Ask for film `28` while keeping that screening in the draft.

```http
POST /schedule/generate
Content-Type: application/json

{
  "filmIDs": [28],
  "screeningIDs": [181],
  "startYear": 2027,
  "startMonth": 1,
  "startDay": 1,
  "endYear": 2027,
  "endMonth": 1,
  "endDay": 1
}
```

With a fresh log before those screenings start, the response contains screenings `181` and `294` in chronological order. Generation leaves the saved schedule unchanged. To save the proposal, send `{"screeningIDs":[181,294]}` to `PUT /schedule`.

## Discovery

| Method | Path | Result |
| --- | --- | --- |
| GET | `/health` | Service health |
| GET | `/screenings` | Entire catalogue, including past screenings |
| GET | `/screenings/:screeningId` | One screening with film and theatre details |
| GET | `/screenings/filter` | Screenings matching all supplied filters |
| GET | `/films/:filmId/poster` | Object with optional `posterURL` |

The filter endpoint accepts comma-separated `filmID`, `theatreID`, and `format` values. Numeric filters are `dayOfWeek` (Sunday is 0), `time`, `earliestTime`, `latestTime`, `minRuntime`, `maxRuntime`, and `maxPriceCents`. Each optional date boundary needs all three components, as in `startYear=2027&startMonth=1&startDay=1`. Date ranges include both endpoints.

## Planning

| Method | Path | Input and behaviour |
| --- | --- | --- |
| GET | `/schedule` | Return saved screenings in chronological order |
| GET | `/schedule/filter` | Require all six start and end date query fields |
| POST | `/schedule/generate` | Supply unique film IDs and both dates. Omit `screeningIDs` to start from the saved schedule |
| POST | `/schedule/preview` | Validate the complete `screeningIDs` array without writing |
| PUT | `/schedule` | Replace the saved schedule with the supplied `screeningIDs` |
| GET | `/interested-films` | Return watchlisted films |
| POST, DELETE | `/interested-films/:filmId` | Add or remove a film and return the remaining film IDs |

## Trips and history

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | `/trips` | List planned, bought, and attended trips |
| PUT | `/trips/:screeningId/bought` | Mark an upcoming saved screening as purchased |
| PUT | `/trips/:screeningId/attended` | Record attendance after the film ends, optionally with `notes` |
| PUT | `/trips/:screeningId/notes` | Update an attended trip with a `notes` string of up to 280 characters |
| GET | `/history` | List attended trips, newest first |
| DELETE | `/history/:screeningId` | Delete an attended trip and its note |
| GET | `/analytics/monthly` | Return monthly counts, spending, theatre visits, and weekday totals |
| GET | `/analytics/monthly/:year/:month` | Return matching monthly summaries as an array |

Successful requests return HTTP 200. Errors include an `error` string. Common responses are 400 for malformed input, 404 for missing resources, 409 for scheduling or status conflicts, and 500 for failed writes.
