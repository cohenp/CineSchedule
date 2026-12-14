import type { Screening, ScreeningCriteria } from "./screening";

function matches(screening: Screening, criteria: ScreeningCriteria): boolean {
	const date = screening.getScreeningDate();
	const time = screening.getTime();
	const film = screening.getFilm();
	if (criteria.filmID && !criteria.filmID.includes(film.getId())) return false;
	if (criteria.theatreID && !criteria.theatreID.includes(screening.getTheatre().getId())) return false;
	if (criteria.startDate && date.isBefore(criteria.startDate)) return false;
	if (criteria.endDate?.isBefore(date)) return false;
	if (criteria.dayOfWeek !== undefined) {
		const day = new Date(0);
		day.setUTCFullYear(date.getYear(), date.getMonth() - 1, date.getDay());
		if (day.getUTCDay() !== criteria.dayOfWeek) return false;
	}
	if (criteria.format && !criteria.format.includes(screening.getFormat())) return false;
	if (criteria.time !== undefined && time !== criteria.time) return false;
	if (criteria.earliestTime !== undefined && time < criteria.earliestTime) return false;
	if (criteria.latestTime !== undefined && time > criteria.latestTime) return false;
	if (criteria.minRuntime !== undefined && film.getRuntime() < criteria.minRuntime) return false;
	if (criteria.maxRuntime !== undefined && film.getRuntime() > criteria.maxRuntime) return false;
	return criteria.maxPriceCents === undefined || screening.getPriceCents() <= criteria.maxPriceCents;
}

/** All available screenings, independent of the user's personal schedule. */
export class ScreeningCollection {
	private readonly screenings: Screening[];

	public constructor(screenings: Screening[]) {
		const ids = new Set<number>();
		for (const s of screenings) {
			if (ids.has(s.getId())) {
				throw new Error(`Duplicate screening id ${s.getId()}`);
			}
			ids.add(s.getId());
		}
		this.screenings = [...screenings];
	}

	public getScreenings(): Screening[] {
		return [...this.screenings];
	}

	public getScreeningsById(id: number): Screening | undefined {
		return this.screenings.find((screening) => screening.getId() === id);
	}

	/** Return matching showtimes in chronological order. All range endpoints are inclusive. */
	public filterScreenings(criteria: ScreeningCriteria): Screening[] {
		if (criteria.startDate && criteria.endDate?.isBefore(criteria.startDate)) {
			throw new Error("End date cannot be before start date.");
		}
		return this.screenings
			.filter((s) => matches(s, criteria))
			.sort((a, b) => {
				const first = a.getScreeningDate();
				const second = b.getScreeningDate();
				if (first.isBefore(second)) return -1;
				if (second.isBefore(first)) return 1;
				return a.getTime() - b.getTime();
			});
	}
}
