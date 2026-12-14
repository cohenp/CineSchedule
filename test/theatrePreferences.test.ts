import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { jsonToCinemaLog } from "../src/server/cinemaLogPersistence";
import { dispatch, type HttpResponse } from "../src/server/framework/router";
import { routes } from "../src/server/routes";
import { type AppService, startService } from "../src/server/service";

let dir: string;
let service: AppService;
const endpoint = "/theatre-preferences";
const oldLog = {
	schedule: { screenings: [] },
	trips: [{ screeningId: 0, status: "attended", notes: "Great seats" }],
	interestedFilmIDs: [],
};

function load(): Promise<AppService> {
	return startService(join(dir, "listings.json"), join(dir, "schedule.json"), join(dir, "log.json"));
}

function update(id: number, action: string): Promise<HttpResponse> {
	return dispatch(routes, service, "PUT", endpoint, { id, action });
}

beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), "theatres-"));
	const screenings = [0, 1].map((id) => ({
		id,
		time: 600,
		format: "Standard",
		ticketURL: "https://example.com",
		priceCents: 1200,
		theatre: { id, name: "Cinema " + id, address: "Main Street", websiteURL: "https://example.com" },
		film: {
			id,
			title: "Movie " + id,
			year: 2001,
			director: "Director",
			runtime: 110,
			synopsis: "",
			ratings: [],
			genres: [],
		},
		screeningDate: { year: 2001, month: 1, day: 1 },
	}));
	await writeFile(join(dir, "listings.json"), JSON.stringify({ screenings }));
	await writeFile(join(dir, "log.json"), JSON.stringify(oldLog));
	service = await load();
});

afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
});

test("upgrades an existing log and retains simultaneous updates across restarts", async () => {
	expect((await dispatch(routes, service, "GET", endpoint, undefined)).body).toEqual({ favourites: [] });
	const changes = await Promise.all([
		update(1, "favourite"),
		update(0, "home"),
		dispatch(routes, service, "PUT", "/trips/0/notes", { notes: "Great film" }),
	]);
	expect(changes.map((r) => r.status)).toEqual([200, 200, 200]);
	service = await load();
	expect(service.cinemaLog.getTrip(0)?.getNotes()).toBe("Great film");
	expect((await dispatch(routes, service, "GET", endpoint, undefined)).body).toEqual({ favourites: [1], home: 0 });
});

test("a theatre can be a favourite and home independently", async () => {
	await update(0, "favourite");
	await update(0, "home");
	expect((await update(0, "unfavourite")).body).toEqual({ favourites: [], home: 0 });
	expect((await update(1, "home")).body).toEqual({ favourites: [], home: 1 });
	expect((await update(0, "clearHome")).status).toBe(409);
	expect((await update(1, "clearHome")).body).toEqual({ favourites: [] });
	expect((await load()).cinemaLog.getTheatrePreferences()).toEqual({ favourites: [] });
});

test("duplicate favourites return a useful conflict and preserve the first save", async () => {
	await update(1, "favourite");
	const duplicate = await update(1, "favourite");
	expect(duplicate).toMatchObject({ status: 409, body: { error: expect.stringContaining("already favourited") } });
	expect((await load()).cinemaLog.getTheatrePreferences()).toEqual({ favourites: [1] });
});

test("invalid updates cannot add an unknown venue", async () => {
	expect((await update(0, "invalid")).status).toBe(400);
	expect((await update(1.5, "home")).status).toBe(400);
	expect((await update(5, "favourite")).status).toBe(404);
	expect((await update(1, "unfavourite")).status).toBe(409);
	expect(service.cinemaLog.getTheatrePreferences()).toEqual({ favourites: [] });
});

test("failed writes leave the current preferences unchanged", async () => {
	await update(0, "home");
	service.cinemaLogFilePath = dir;
	expect((await update(1, "favourite")).status).toBe(500);
	expect(service.cinemaLog.getTheatrePreferences()).toEqual({ favourites: [], home: 0 });
});

test.each([{ favourites: [0, 0] }, { favourites: [5] }, { favourites: [], home: 5 }, { favourites: ["1"] }, {}])(
	"rejects invalid saved preferences %j",
	(theatrePreferences) => {
		expect(jsonToCinemaLog({ ...oldLog, theatrePreferences }, service.collection).ok).toBe(false);
	},
);
