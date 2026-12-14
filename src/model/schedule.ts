import type { Result } from "../result";
import type { Film } from "./film";
import type { Screening, ScreeningDate } from "./screening";
import type { ScreeningCollection } from "./screeningCollection";

// Put local showtimes on one minute scale, even across month and year boundaries.
function startMinute(screening: Screening): number {
	const date = screening.getScreeningDate();
	const midnight = new Date(0);
	midnight.setUTCFullYear(date.getYear(), date.getMonth() - 1, date.getDay());
	return midnight.getTime() / 60_000 + screening.getTime();
}

function endMinute(screening: Screening): number {
	return startMinute(screening) + screening.getFilm().getRuntime();
}

function conflicts(a: Screening, b: Screening): boolean {
	return startMinute(a) < endMinute(b) && startMinute(b) < endMinute(a);
}

/** An immutable, chronological set of non-overlapping screenings. */
export class Schedule {
	private readonly screenings: Screening[];

	public constructor(screenings: Screening[]) {
		this.screenings = [...screenings].sort((a, b) => startMinute(a) - startMinute(b));
		const ids = new Set<number>();
		let previous: Screening | undefined;
		for (const screening of this.screenings) {
			if (ids.has(screening.getId())) {
				throw new Error("Duplicate screening ID.");
			}
			ids.add(screening.getId());
			if (previous && conflicts(previous, screening)) {
				throw new Error("Screening overlaps with an existing screening.");
			}
			previous = screening;
		}
	}

	public getScreenings(): Screening[] {
		return [...this.screenings];
	}

	public getScreeningsById(id: number): Screening | undefined {
		return this.screenings.find((s) => s.getId() === id);
	}

	public overlaps(screening: Screening): boolean {
		return this.screenings.some((s) => conflicts(s, screening));
	}

	public addScreening(screening: Screening): Schedule {
		return new Schedule([...this.screenings, screening]);
	}

	public removeScreening(screening: Screening): Schedule {
		if (!this.getScreeningsById(screening.getId())) {
			throw new Error("Screening not found in schedule.");
		}
		return new Schedule(this.screenings.filter((s) => s.getId() !== screening.getId()));
	}

	public editSchedule(oldScreening: Screening, newScreening: Screening): Schedule {
		return this.removeScreening(oldScreening).addScreening(newScreening);
	}

	/** Both endpoints are inclusive, using each screening's start date. */
	public getScreeningsByDateRange(startDate: ScreeningDate, endDate: ScreeningDate): Screening[] {
		if (endDate.isBefore(startDate)) {
			throw new Error("Start date must be before or equal to end date.");
		}
		return this.screenings.filter((s) => {
			const date = s.getScreeningDate();
			return startDate.isOnOrBefore(date) && date.isOnOrBefore(endDate);
		});
	}
}

// Even ignoring film identities, the earliest-finish greedy algorithm gives an
// upper bound on how many remaining screenings can fit in the available time.
function hasCapacity(groups: Screening[][]): boolean {
	let freeAt = -Infinity;
	let count = 0;
	for (const screening of groups.flat().sort((a, b) => endMinute(a) - endMinute(b))) {
		if (startMinute(screening) >= freeAt) {
			freeAt = endMinute(screening);
			if (++count === groups.length) return true;
		}
	}
	return false;
}

function chooseScreenings(groups: Screening[][]): Screening[] | undefined {
	if (groups.length === 0) return [];
	// Try the most constrained film first. A film losing its last option
	// immediately rules out this branch, without rescanning the collection.
	const [choices, ...remaining] = groups.sort((a, b) => a.length - b.length);
	if (!choices.length || !hasCapacity(groups)) return undefined;

	for (const choice of choices) {
		const next = remaining.map((group) => group.filter((s) => !conflicts(choice, s)));
		const rest = chooseScreenings(next);
		if (rest) return [choice, ...rest];
	}
	return undefined;
}

/** Keep the draft intact and find one compatible in-range showing per requested film. */
export function generateSchedule(
	schedule: Schedule,
	collection: ScreeningCollection,
	films: Film[],
	startDate: ScreeningDate,
	endDate: ScreeningDate,
): Result<Schedule, string> {
	if (endDate.isBefore(startDate)) {
		return { ok: false, error: "Start date must be before or equal to end date." };
	}

	const candidates = new Map<number, Screening[]>();
	for (const film of films) candidates.set(film.getId(), []);
	for (const screening of collection.filterScreenings({ startDate, endDate })) {
		const id = screening.getFilm().getId();
		if (!candidates.has(id)) continue;
		if (schedule.getScreeningsById(screening.getId())) {
			candidates.delete(id);
		} else if (!schedule.overlaps(screening)) {
			candidates.get(id)?.push(screening);
		}
	}

	const additions = chooseScreenings([...candidates.values()]);
	if (!additions) {
		return { ok: false, error: "Could not generate a valid schedule with the given films and date range." };
	}
	return { ok: true, value: new Schedule([...schedule.getScreenings(), ...additions]) };
}
