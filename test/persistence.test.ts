import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { CinemaLog } from "../src/model/cinemaLog";
import { createRating, Film } from "../src/model/film";
import { Screening, ScreeningDate } from "../src/model/screening";
import { ScreeningCollection } from "../src/model/screeningCollection";
import { Theatre } from "../src/model/theatre";
import { loadCinemaLog } from "../src/server/cinemaLogPersistence";
import { dispatch } from "../src/server/framework/router";
import { writeJsonFile } from "../src/server/persistence";
import { routes } from "../src/server/routes";
import { loadSchedule } from "../src/server/schedulePersistence";
import { loadScreeningCollection, saveScreeningCollection } from "../src/server/screeningCollectionPersistence";
import { type AppService, startService } from "../src/server/service";

describe("Persistence", () => {
	let tempDir: string;
	let collectionPath: string;
	let schedulePath: string;
	let cinemaLogPath: string;
	let service: AppService;
	let screening1: Screening;
	let screening2: Screening;

	// Always pass the third path so tests never read/write data/cinemaLog.json.
	function restartService(): Promise<AppService> {
		return startService(collectionPath, schedulePath, cinemaLogPath);
	}

	beforeEach(async () => {
		tempDir = await mkdtemp(join(tmpdir(), "movie-persist-tests-"));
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

		// Use future dates: CinemaLog refuses to newly schedule past showtimes.
		screening1 = new Screening(
			101,
			film1,
			theatre,
			new ScreeningDate(2028, 10, 28),
			"Standard",
			600,
			1500,
			"https://example.com/tickets/101",
		);

		screening2 = new Screening(
			102,
			film2,
			theatre,
			new ScreeningDate(2028, 10, 28),
			"IMAX",
			900,
			2000,
			"https://example.com/tickets/102",
		);

		await saveScreeningCollection(collectionPath, new ScreeningCollection([screening1, screening2]));
		service = await restartService();
	});

	afterEach(async () => {
		await rm(tempDir, { recursive: true, force: true });
	});

	test("a missing collection file loads as an empty collection", async () => {
		const result = await loadScreeningCollection(join(tempDir, "nothing.json"));
		expect(result.ok).to.equal(true);
		if (result.ok) {
			expect(result.value.getScreenings()).to.have.length(0);
		}
	});

	test("a missing legacy schedule file loads as an empty schedule", async () => {
		const result = await loadSchedule(join(tempDir, "nothing.json"));
		expect(result.ok).to.equal(true);
		if (result.ok) {
			expect(result.value.getScreenings()).to.have.length(0);
		}
	});

	test("a collection file that is not JSON is refused", async () => {
		await writeFile(collectionPath, "{ not json", "utf8");
		const result = await loadScreeningCollection(collectionPath);
		expect(result.ok).to.equal(false);
	});

	test("a screening with a string ID is refused", async () => {
		const bad = {
			id: "101",
			film: {},
			theatre: {},
			screeningDate: {},
			format: "Standard",
			time: 600,
			priceCents: 1500,
			ticketURL: "x",
		};
		await writeJsonFile(collectionPath, { screenings: [bad] });
		const result = await loadScreeningCollection(collectionPath);
		expect(result.ok).to.equal(false);
	});

	test("a screening with an unknown format is refused", async () => {
		const bad = {
			id: 101,
			film: {},
			theatre: {},
			screeningDate: {},
			format: "VHS",
			time: 600,
			priceCents: 1500,
			ticketURL: "x",
		};
		await writeJsonFile(collectionPath, { screenings: [bad] });
		const result = await loadScreeningCollection(collectionPath);
		expect(result.ok).to.equal(false);
	});

	test("a collection with duplicate screening IDs is refused", async () => {
		await writeJsonFile(collectionPath, {
			screenings: [screening1, screening1],
		});
		const result = await loadScreeningCollection(collectionPath);
		expect(result.ok).to.equal(false);
	});

	test("a legacy schedule with overlapping screenings is refused", async () => {
		await writeJsonFile(schedulePath, {
			screenings: [screening1, screening1],
		});
		const result = await loadSchedule(schedulePath);
		expect(result.ok).to.equal(false);
	});

	test("PUT /schedule saves a screening and restores it after restart", async () => {
		const response = await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [101] });
		expect(response.status).to.equal(200);
		expect(response.body).to.deep.equal([screening1]);

		const restarted = await restartService();
		const saved = restarted.cinemaLog.getSchedule().getScreeningsById(101);
		expect(saved).to.not.equal(undefined);
		expect(saved?.getFilm().getTitle()).to.equal("Inception");
		expect(restarted.cinemaLog.getTrip(101)?.getStatus()).to.equal("planned");
	});

	test("PUT /schedule rejects overlaps and preserves the previous save", async () => {
		const screening3 = new Screening(
			103,
			screening1.getFilm(),
			screening1.getTheatre(),
			new ScreeningDate(2028, 10, 28),
			"Standard",
			620,
			1500,
			"https://example.com/tickets/103",
		);
		await saveScreeningCollection(collectionPath, new ScreeningCollection([screening1, screening2, screening3]));
		const fresh = await restartService();

		const firstSave = await dispatch(routes, fresh, "PUT", "/schedule", { screeningIDs: [101] });
		expect(firstSave.status).to.equal(200);

		const response = await dispatch(routes, fresh, "PUT", "/schedule", { screeningIDs: [101, 103] });
		expect(response.status).to.equal(409);
		expect(response.body).to.deep.equal({
			error: "Screening overlaps with an existing screening.",
		});

		const restarted = await restartService();
		expect(restarted.cinemaLog.getSchedule().getScreenings()).to.deep.equal([screening1]);
	});

	test("POST /schedule/preview does not change the saved schedule", async () => {
		const preview = await dispatch(routes, service, "POST", "/schedule/preview", { screeningIDs: [101] });
		expect(preview.status).to.equal(200);
		expect(preview.body).to.deep.equal([screening1]);
		expect(service.cinemaLog.getSchedule().getScreenings()).to.deep.equal([]);

		const restarted = await restartService();
		expect(restarted.cinemaLog.getSchedule().getScreenings()).to.deep.equal([]);
	});

	test("PUT /schedule replaces the saved schedule instead of accumulating screenings", async () => {
		const first = await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [101] });
		expect(first.status).to.equal(200);

		const second = await dispatch(routes, service, "PUT", "/schedule", { screeningIDs: [102] });
		expect(second.status).to.equal(200);

		const restarted = await restartService();
		expect(restarted.cinemaLog.getSchedule().getScreenings()).to.deep.equal([screening2]);
		expect(restarted.cinemaLog.getTrip(101)).to.equal(undefined);
		expect(restarted.cinemaLog.getTrip(102)?.getStatus()).to.equal("planned");
	});

	test("startService refuses invalid overlapping legacy schedule data", async () => {
		await writeJsonFile(schedulePath, {
			screenings: [screening1, screening1],
		});
		await expect(restartService()).rejects.toThrow();
	});
});
