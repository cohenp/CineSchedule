import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { ScreeningCollection } from "../src/model/screeningCollection";
import { jsonToCinemaLog, loadCinemaLog } from "../src/server/cinemaLogPersistence";
import { parseScreening } from "../src/server/validate";

const booking = {
	id: 1,
	format: "Standard",
	priceCents: 1200,
	time: 800,
	ticketURL: "https://example.com/tickets",
	film: { id: 2, title: "Film", year: 2025, director: "Director", synopsis: "", runtime: 100, ratings: [], genres: [] },
	theatre: { id: 3, name: "Cinema", address: "Address", websiteURL: "https://example.com" },
	screeningDate: { year: 2026, month: 5, day: 1 },
};
const catalogue = new ScreeningCollection([parseScreening(booking)]);
const log: {
	schedule: { screenings: (typeof booking)[] };
	trips: { screeningId: number; status: string }[];
	interestedFilmIDs: number[];
} = {
	schedule: { screenings: [booking] },
	trips: [{ screeningId: 1, status: "bought" }],
	interestedFilmIDs: [],
};

test("restores a matching booking and rejects missing catalogue records or trips", () => {
	expect(jsonToCinemaLog(log, catalogue).ok).toBe(true);
	expect(jsonToCinemaLog(log, new ScreeningCollection([])).ok).toBe(false);
	expect(jsonToCinemaLog({ ...log, trips: [] }, catalogue).ok).toBe(false);
});

test.each([
	{ time: 801 },
	{ theatre: { ...booking.theatre, id: 9 } },
	{ film: { ...booking.film, runtime: 99 } },
	{ format: "IMAX" },
	{ priceCents: 1500 },
	{ screeningDate: { ...booking.screeningDate, day: 2 } },
])("rejects inconsistent booking %j", (change) => {
	const schedule = { screenings: [{ ...booking, ...change }] };
	expect(jsonToCinemaLog({ ...log, schedule }, catalogue)).toMatchObject({
		ok: false,
		error: expect.stringContaining("catalogue"),
	});
});

test("rejects malformed values in the listings themselves", () => {
	expect(() => parseScreening({ ...booking, id: -1 })).toThrow();
	expect(() => parseScreening({ ...booking, time: 700.5 })).toThrow();
	expect(() => parseScreening({ ...booking, film: { ...booking.film, ratings: [{}] } })).toThrow();
});

test("checks legacy bookings against the same catalogue", async () => {
	const directory = await mkdtemp(join(tmpdir(), "restore-"));
	try {
		const path = join(directory, "schedule.json");
		await writeFile(path, JSON.stringify(log.schedule));
		const result = await loadCinemaLog(join(directory, "missing.json"), new ScreeningCollection([]), path);
		expect(result.ok).toBe(false);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
