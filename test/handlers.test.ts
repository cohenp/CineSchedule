import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createRating, Film } from "../src/model/film";
import { Screening, ScreeningDate } from "../src/model/screening";
import { ScreeningCollection } from "../src/model/screeningCollection";
import { Theatre } from "../src/model/theatre";
import { dispatch, type HttpResponse } from "../src/server/framework/router";
import { routes } from "../src/server/routes";
import { saveScreeningCollection } from "../src/server/screeningCollectionPersistence";
import { type AppService, startService } from "../src/server/service";

describe("Screening routes", () => {
	let tempDir: string;
	let collectionPath: string;
	let schedulePath: string;
	let cinemaLogPath: string;
	let service: AppService;
	let screening1: Screening;
	let screening2: Screening;

	beforeEach(async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-10-27T12:00Z"));
		tempDir = await mkdtemp(join(tmpdir(), "movie-tests-"));
		collectionPath = join(tempDir, "screenings.json");
		schedulePath = join(tempDir, "schedule.json");
		cinemaLogPath = join(tempDir, "cinemaLog.json");

		const film1 = new Film(
			1,
			"Inception",
			2010,
			"Christopher Nolan",
			"A thief enters people's dreams.",
			148,
			[createRating("IMDb", 8.8, 10)],
			["Sci-Fi", "Thriller"],
		);

		const film2 = new Film(
			2,
			"Parasite",
			2019,
			"Bong Joon-ho",
			"A poor family becomes involved with a wealthy family.",
			132,
			[createRating("IMDb", 8.5, 10)],
			["Drama", "Thriller"],
		);

		const theatre = new Theatre(1, "Test Cinema", "123 Movie Street", "https://example.com");

		screening1 = new Screening(
			101,
			film1,
			theatre,
			new ScreeningDate(2026, 10, 28),
			"Standard",
			600,
			1500,
			"https://example.com/tickets/101",
		);

		screening2 = new Screening(
			102,
			film2,
			theatre,
			new ScreeningDate(2026, 10, 28),
			"IMAX",
			900,
			2000,
			"https://example.com/tickets/102",
		);

		const collection = new ScreeningCollection([screening1, screening2]);

		const saved = await saveScreeningCollection(collectionPath, collection);

		expect(saved.ok).to.equal(true);

		service = await startService(collectionPath, schedulePath, cinemaLogPath);
	});

	afterEach(async () => {
		vi.useRealTimers();
		await rm(tempDir, { recursive: true, force: true });
	});

	test("GET /screenings returns all available screenings", async () => {
		const response = await dispatch(routes, service, "GET", "/screenings", undefined);

		expect(response.status).to.equal(200);
		expect(response.body).to.deep.equal([screening1, screening2]);
	});

	test("GET /screenings/:screeningId returns a screening", async () => {
		const response = await dispatch(routes, service, "GET", "/screenings/101", undefined);

		expect(response.status).to.equal(200);
		expect(response.body).to.deep.equal(screening1);
	});

	test("GET /schedule/filter with end before start returns 400", async () => {
		const response = await dispatch(
			routes,
			service,
			"GET",
			"/schedule/filter?startYear=2026&startMonth=10&startDay=28&endYear=2026&endMonth=10&endDay=20",
			undefined,
		);

		expect(response.status).to.equal(400);
		expect(response.body).to.deep.equal({
			error: "End date must be on or after start date.",
		});
	});

	// USER STORY 3:
	test("GET /screenings/filter by format returns matching screenings", async () => {
		const response = await dispatch(routes, service, "GET", "/screenings/filter?format=IMAX", undefined);

		expect(response.status).to.equal(200);
		expect(response.body).to.deep.equal([screening2]);
	});

	test("GET /screenings/filter with an unknown format returns 400", async () => {
		const response = await dispatch(routes, service, "GET", "/screenings/filter?format=imax", undefined);

		expect(response.status).to.equal(400);
		expect(response.body).to.have.property("error");
	});

	// USER STORY 4:
	test("POST /schedule/generate builds a schedule for the chosen films", async () => {
		const response = await dispatch(routes, service, "POST", "/schedule/generate", {
			filmIDs: [1, 2],
			screeningIDs: [],
			startYear: 2026,
			startMonth: 10,
			startDay: 28,
			endYear: 2026,
			endMonth: 10,
			endDay: 28,
		});

		expect(response.status).to.equal(200);
		expect(response.body).to.deep.equal([screening1, screening2]);
	});

	test("POST /schedule/generate with no screenings in range returns 409", async () => {
		const response = await dispatch(routes, service, "POST", "/schedule/generate", {
			filmIDs: [1],
			screeningIDs: [],
			startYear: 2026,
			startMonth: 11,
			startDay: 1,
			endYear: 2026,
			endMonth: 11,
			endDay: 2,
		});

		expect(response.status).to.equal(409);
		expect(response.body).to.deep.equal({
			error: "Could not generate a valid schedule with the given films and date range.",
		});
	});

	test("Vancouver start time excludes past additions and generation but keeps existing bookings", async () => {
		const put = (screeningIDs: number[]): Promise<HttpResponse> =>
			dispatch(routes, service, "PUT", "/schedule", { screeningIDs });
		vi.setSystemTime(new Date("2026-10-28T16:59Z"));
		expect((await put([101])).status).toBe(200);
		vi.setSystemTime(new Date("2026-10-28T17:00Z"));
		expect((await dispatch(routes, service, "PUT", "/trips/101/attended", undefined)).status).toBe(409);
		expect((await put([101, 102])).status).toBe(200);
		expect((await dispatch(routes, service, "PUT", "/trips/101/bought", undefined)).status).toBe(409);
		expect((await put([])).status).toBe(200);
		expect((await put([101])).status).toBe(409);
		expect(
			(
				await dispatch(routes, service, "POST", "/schedule/generate", {
					filmIDs: [1],
					startYear: 2026,
					startMonth: 10,
					startDay: 28,
					endYear: 2026,
					endMonth: 10,
					endDay: 28,
				})
			).status,
		).toBe(409);
	});

	test("serialized saves preserve both edits and refuse planned watchlist entries", async () => {
		await Promise.all([1, 2].map((id) => dispatch(routes, service, "POST", "/interested-films/" + id, undefined)));
		const restored = await startService(collectionPath, schedulePath, cinemaLogPath);
		expect(restored.cinemaLog.getInterestedFilmIDs()).toEqual([1, 2]);
		await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [101] });
		expect(service.cinemaLog.getInterestedFilmIDs()).toEqual([2]);
		expect((await dispatch(routes, service, "POST", "/interested-films/1", undefined)).status).toBe(409);
	});

	test("failed writes leave the previous log active", async () => {
		service.cinemaLogFilePath = tempDir;
		expect((await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [101] })).status).toBe(500);
		expect(service.cinemaLog.getSchedule().getScreenings()).toEqual([]);
	});

	test("attendance, notes, monthly stats and deletion survive restart", async () => {
		const update = (action: string, body?: unknown): Promise<HttpResponse> =>
			dispatch(routes, service, "PUT", "/trips/101/" + action, body);
		await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [101] });
		expect((await update("notes", { notes: "no" })).status).toBe(409);
		expect((await update("attended")).status).toBe(409);
		expect((await update("bought")).status).toBe(200);
		expect((await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [] })).status).toBe(409);
		vi.setSystemTime(new Date("2026-10-29T00:00Z"));
		expect((await update("attended")).status).toBe(200);
		expect((await update("notes", { notes: "x".repeat(281) })).status).toBe(400);
		expect((await update("notes", { notes: "Great crowd" })).status).toBe(200);
		service = await startService(collectionPath, schedulePath, cinemaLogPath);
		expect(service.cinemaLog.getSchedule().getScreenings()).toEqual([]);
		expect(service.cinemaLog.getHistory()[0].getNotes()).toBe("Great crowd");
		expect(service.cinemaLog.getMonthlyAnalytics()).toEqual([
			{
				year: 2026,
				month: 10,
				totalTrips: 1,
				totalSpentCents: 1500,
				theatres: { "Test Cinema": 1 },
				weekdays: Object.fromEntries([["Wednesday", 1]]),
			},
		]);
		expect((await dispatch(routes, service, "DELETE", "/history/101", undefined)).status).toBe(200);
		expect((await startService(collectionPath, schedulePath, cinemaLogPath)).cinemaLog.getHistory()).toEqual([]);
	});
});
