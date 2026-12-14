import { vancouverNow } from "../cinemaTime";
import type { FilmData, ScreeningData } from "../client/api";

export function getUniqueFilms(screenings: ScreeningData[]): FilmData[] {
	const films: FilmData[] = [];
	const filmIds = new Set<number>();

	for (const screening of screenings) {
		const film = screening.film;

		if (!filmIds.has(film.id)) {
			films.push(film);
			filmIds.add(film.id);
		}
	}

	return films;
}

export function searchFilms(films: FilmData[], query: string): FilmData[] {
	const correctedQuery = query.trim().toLowerCase();
	if (correctedQuery === "") {
		return films;
	}

	return films.filter((film) => film.title.toLowerCase().includes(correctedQuery));
}

export function groupScreeningsByDate(screenings: ScreeningData[]): Map<string, ScreeningData[]> {
	const groupedScreenings = new Map<string, ScreeningData[]>();

	for (const screening of screenings) {
		const date = screening.screeningDate;
		const key = `${date.year}-${date.month}-${date.day}`;

		const group = groupedScreenings.get(key);

		if (group === undefined) {
			groupedScreenings.set(key, [screening]);
		} else {
			group.push(screening);
		}
	}

	return groupedScreenings;
}

export function sortScreenings(screenings: ScreeningData[]): ScreeningData[] {
	return [...screenings].sort((a, b) => {
		const aDate = a.screeningDate;
		const bDate = b.screeningDate;

		return aDate.year - bDate.year || aDate.month - bDate.month || aDate.day - bDate.day || a.time - b.time;
	});
}

export function isUpcomingScreening(screening: ScreeningData, now: Date = new Date()): boolean {
	const date = screening.screeningDate;

	const start = new Date(date.year, date.month - 1, date.day, Math.floor(screening.time / 60), screening.time % 60);

	return start > vancouverNow(now);
}

export function isFinished(screening: ScreeningData, now = new Date()): boolean {
	const { year, month, day } = screening.screeningDate;
	return new Date(year, month - 1, day, 0, screening.time + screening.film.runtime) <= vancouverNow(now);
}
