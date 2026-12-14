import type { ScreeningData } from "./client/apiTypes";
import type { Screening } from "./model/screening";

type Showing = Screening | ScreeningData;

// Compare Vancouver wall times on a single minute scale, independent of the device time zone.
function minute(year: number, month: number, day: number, time: number): number {
	const midnight = new Date(0);
	midnight.setUTCFullYear(year, month - 1, day);
	return midnight.getTime() / 60_000 + time;
}

export function startMinute(show: Showing): number {
	if ("getScreeningDate" in show) {
		const date = show.getScreeningDate();
		return minute(date.getYear(), date.getMonth(), date.getDay(), show.getTime());
	}
	const { year, month, day } = show.screeningDate;
	return minute(year, month, day, show.time);
}

function duration(show: Showing): number {
	return "getFilm" in show ? show.getFilm().getRuntime() : show.film.runtime;
}

export function endMinute(show: Showing): number {
	return startMinute(show) + duration(show);
}

/** Adjacent screenings are allowed, even when the first one runs past midnight. */
export function conflicts(a: Showing, b: Showing): boolean {
	const first = startMinute(a);
	const second = startMinute(b);
	return first < second + duration(b) && second < first + duration(a);
}

export function conflictingScreening(
	candidate: ScreeningData,
	draft: readonly ScreeningData[],
): ScreeningData | undefined {
	return draft.find((existing) => existing.id !== candidate.id && conflicts(candidate, existing));
}
