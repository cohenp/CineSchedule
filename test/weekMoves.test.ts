import { expect, test } from "vitest";
import type { ScreeningData } from "../src/client/apiTypes";
import { weekMoves } from "../src/view/weekMoves";

const monday = new Date(2026, 11, 28);
const beforeWeek = new Date("2026-12-26T14:00:00Z");

function show(id: number, dayOffset: number, time: number, filmId = 1): ScreeningData {
	const date = new Date(2026, 11, 28 + dayOffset);
	return {
		id,
		time,
		screeningDate: { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() },
		film: { id: filmId, title: "Film", year: 2025, director: "", synopsis: "", runtime: 120, genres: [], ratings: [] },
		theatre: { id: 1, name: "Cinema", address: "", websiteURL: "" },
		format: "DCP",
		priceCents: 1200,
		ticketURL: "",
	};
}

test("offers the same film in chronological order through Sunday across a year boundary", () => {
	const source = show(1, 0, 600);
	const earlier = show(2, 0, 570);
	const later = show(3, 0, 630);
	const sunday = show(4, 6, 1439);
	const catalogue = [sunday, show(5, 7, 0), later, source, show(6, -1, 1439), earlier, show(7, 1, 600, 2)];
	const moves = weekMoves([source], catalogue, [], monday, beforeWeek);
	expect(moves.get(1)).toEqual([earlier, later, sunday]);
	expect(catalogue[0]).toBe(sunday);
});

test("keeps empty options for movable bookings and skips bought, started and off-week sources", () => {
	const draft = [show(1, 0, 600), show(2, 1, 600), show(3, 2, 600), show(4, 7, 600)];
	const now = new Date("2026-12-28T18:00:00Z"); // Monday 10 am in Vancouver.
	const moves = weekMoves(draft, [...draft, show(5, 0, 599)], [2], monday, now);
	expect([...moves]).toEqual([[3, []]]);
});

test("checks other bookings across both week boundaries and allows adjacent screenings", () => {
	const source = show(1, 2, 600);
	const draft = [source, show(2, -1, 1380, 2), show(3, 7, 60, 3), show(4, 3, 900, 4)];
	const mondayAfter = show(5, 0, 60);
	const sundayBefore = show(6, 6, 1380);
	const catalogue = [show(7, 0, 59), show(8, 6, 1381), show(9, 3, 899), sundayBefore, mondayAfter];
	expect(weekMoves(draft, catalogue, [4], monday, beforeWeek).get(1)).toEqual([mondayAfter, sundayBefore]);
});
