# CineSchedule

**Choose the films you want to see. Find a set of Vancouver showtimes that fit together.**

I built CineSchedule because planning a double feature in Vancouver meant comparing multiple theatre websites and calculating end times by hand. The app brings screenings into one calendar, checks for conflicts, and finds alternatives around tickets you already have.

**TypeScript** · **Node.js** · **REST API** · **Vitest** · **94 automated tests**

[Scheduling algorithm](src/model/schedule.ts) · [Interactive calendar](src/ui/ScheduleCalander.ts) · [API reference](API.md) · [Dashboard integration test](test/dashboard.test.ts)

## A double feature in practice

Suppose you've picked the 2 pm screening of *Paris, Texas* at VIFF Centre. You also want to see *The Thin Red Line*. These are the options in the sample catalogue for January 1, 2027.

| Film | Theatre | Vancouver time | Decision |
| --- | --- | --- | --- |
| The Thin Red Line | VIFF Centre | 1:00–3:50 pm | Overlaps by 110 minutes |
| **Paris, Texas** | **VIFF Centre** | **2:00–4:25 pm** | **Keep existing booking** |
| **The Thin Red Line** | **Cineplex Cinemas International Village** | **6:00–8:50 pm** | **Add to draft** |

The two screenings cost **$41.00** together and leave **95 minutes** between films. The planner checks runtimes. You decide whether the gap is enough for travel.

## Explore the app

- **Discover** films by title, theatre, date, weekday, time, format, runtime, and ticket price. Save interesting films to a watchlist.
- **Build a schedule** manually or generate one from a list of films. Preview the changes and switch showtimes before saving.
- **Plan across days** using a day, week, month, or custom date range. Purchased tickets stay in the schedule when you clear a draft.
- **Track visits** by confirming attendance after a film ends. Add a note and compare monthly spending, theatres, and favourite days of the week.

## How the scheduler works

The [schedule model](src/model/schedule.ts) first eliminates showtimes that conflict with existing bookings. It tries the film with the fewest options first, then removes incompatible screenings for the remaining films. If a choice leads to a dead end, the search backtracks.

An earliest-finish calculation gives an upper bound on how many screenings can fit. When even that bound falls short, the search skips the branch. The worst case remains exponential. The same overlap check handles manual edits, screenings that cross midnight, and films that start exactly when another ends.

The [browser planner](src/ui/planner.ts) keeps draft changes separate from saved bookings. The [server](src/server/routes.ts) queues edits and [writes each change to a temporary file](src/server/persistence.ts) before replacing the saved log. A failed write leaves the previous schedule intact.

## Run locally

Use Node.js 24 and pnpm 10.

```sh
git clone https://github.com/cohenp/CineSchedule.git
cd CineSchedule
pnpm install --frozen-lockfile
pnpm start
```

Open [localhost:3000](http://localhost:3000). Go to **Schedule → Generate Schedule**, choose a date range and two films, then review the proposal. Choose **Apply to Draft** followed by **Save Changes** to keep it.

The [sample catalogue](data/screenings.json) contains **387 screenings of 60 films at 8 venues** from November 4, 2026 through February 8, 2027. These are demo listings with placeholder ticket links. Discover only shows upcoming screenings, so the catalogue needs fresh dates after the last showing.

This is a local, single-user app. The server stores bookings, notes, and watchlist entries in `data/cinemaLog.json`, which Git ignores. Poster lookup is optional. See the [development guide](DEV.md) for configuration.

## Verify the project

```sh
pnpm build
pnpm lint
pnpm test
```

The [test suite](test) covers the scheduler, filtering, calendar navigation, trip history, and recovery from invalid saves. A [dashboard integration test](test/dashboard.test.ts) exercises the browser UI and the real API handlers together, then reopens a temporary log to verify that the visit and notes survived.
