import type { ScreeningData } from "../client/apiTypes";
import { conflictingScreening, startMinute } from "../screeningTime";
import { isUpcomingScreening, sortScreenings } from "./films";

/** A missing key means the booking is locked. An empty list means no compatible showing this week. */
export function weekMoves(
	draft: ScreeningData[],
	catalogue: ScreeningData[],
	bought: number[],
	weekStart: Date,
	now = new Date(),
): Map<number, ScreeningData[]> {
	const first = Date.UTC(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate()) / 60_000;
	const next = first + 7 * 24 * 60;
	const available = (s: ScreeningData): boolean => {
		const start = startMinute(s);
		return start >= first && start < next && isUpcomingScreening(s, now);
	};
	const booked = new Set(draft.map((s) => s.id));
	const candidates = sortScreenings(catalogue.filter((s) => !booked.has(s.id) && available(s)));
	const moves = new Map<number, ScreeningData[]>();
	for (const source of draft) {
		if (bought.includes(source.id) || !available(source)) continue;
		const others = draft.filter((s) => s.id !== source.id);
		const options = candidates.filter((s) => s.film.id === source.film.id && !conflictingScreening(s, others));
		moves.set(source.id, options);
	}
	return moves;
}
