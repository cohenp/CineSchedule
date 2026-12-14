import { describe, expect, test } from "vitest";
import { Film } from "../src/model/film";
import { generateSchedule, Schedule } from "../src/model/schedule";
import { Screening, ScreeningDate } from "../src/model/screening";
import { ScreeningCollection } from "../src/model/screeningCollection";
import { Theatre } from "../src/model/theatre";

const film1: Film = new Film(
	1,
	"Oppenheimer",
	2023,
	"Christopher Nolan",
	"The story of J. Robert Oppenheimer and the development of the atomic bomb.",
	180,
	[],
	["Drama", "History"],
);

const film2: Film = new Film(
	2,
	"The Grand Budapest Hotel",
	2014,
	"Wes Anderson",
	"A hotel concierge and his lobby boy become involved in a stolen painting and a family fortune.",
	100,
	[],
	["Comedy", "Drama"],
);

const theatre1: Theatre = new Theatre(1, "The Rio Theatre", "1660 E Broadway, Vancouver, BC", "https://riotheatre.ca");

const theatre2: Theatre = new Theatre(2, "The VIFF Centre", "1181 Seymour St, Vancouver, BC", "https://viff.org");

const screeningDate1: ScreeningDate = new ScreeningDate(2023, 5, 15);
const screeningDate2: ScreeningDate = new ScreeningDate(2023, 5, 16);

const screening1: Screening = new Screening(
	1,
	film1,
	theatre1,
	screeningDate1,
	"IMAX",
	120,
	1500,
	"https://riotheatre.ca/tickets/1",
);

const screening2: Screening = new Screening(
	2,
	film2,
	theatre2,
	screeningDate2,
	"Standard",
	300,
	1200,
	"https://viff.org/tickets/2",
);

// Overlaps screening1: starts 30 minutes after screening1,
// while screening1 runs for 180 minutes.
const overlappingScreening: Screening = new Screening(
	3,
	film1,
	theatre1,
	screeningDate1,
	"IMAX",
	150,
	1500,
	"https://riotheatre.ca/tickets/3",
);

// Does not overlap screening1, but has the same date.
const nonOverlappingScreening: Screening = new Screening(
	4,
	film2,
	theatre1,
	screeningDate1,
	"Standard",
	400,
	1200,
	"https://riotheatre.ca/tickets/4",
);

describe("Schedule constructor", () => {
	test("should create an empty schedule", () => {
		const schedule = new Schedule([]);
		expect(schedule.getScreenings()).toStrictEqual([]);
	});

	test("should create a schedule with the given screenings", () => {
		const schedule = new Schedule([screening1, screening2]);
		expect(schedule.getScreenings()).toStrictEqual([screening1, screening2]);
	});

	test("should not expose its internal screenings array", () => {
		const schedule = new Schedule([screening1]);
		const screenings = schedule.getScreenings();

		screenings.push(screening2);

		expect(schedule.getScreenings()).toStrictEqual([screening1]);
	});
});

describe("overlaps", () => {
	test("checks both sides of midnight across years but permits adjacent bookings", () => {
		const late = new Screening(
			5,
			film1,
			theatre1,
			new ScreeningDate(2026, 12, 31),
			"Standard",
			1380,
			1000,
			"https://example.com/late",
		);
		const morning = new ScreeningDate(2027, 1, 1);
		const early = new Screening(6, film2, theatre2, morning, "Standard", 119, 1000, "https://example.com/early");
		const adjacent = new Screening(7, film2, theatre2, morning, "Standard", 120, 1000, "https://example.com/adjacent");
		expect(new Schedule([late]).overlaps(early)).toBe(true);
		expect(new Schedule([early]).overlaps(late)).toBe(true);
		expect(() => new Schedule([early, late])).toThrow(/overlaps/);
		expect(new Schedule([late]).addScreening(adjacent).getScreenings()).toEqual([late, adjacent]);
		const collection = new ScreeningCollection([late, early]);
		expect(generateSchedule(new Schedule([late]), collection, [film2], morning, morning).ok).toBe(false);
	});

	test("rejects duplicate IDs even when their dates differ", () => {
		const duplicate = new Screening(1, film2, theatre2, screeningDate2, "Standard", 600, 1000, "https://example.com");
		expect(() => new Schedule([screening1]).addScreening(duplicate)).toThrow(/Duplicate/);
	});

	test("should return true if a screening overlaps an existing screening", () => {
		const schedule = new Schedule([screening1]);

		expect(schedule.overlaps(overlappingScreening)).toBe(true);
	});

	test("should return false if a screening does not overlap an existing screening", () => {
		const schedule = new Schedule([screening1]);

		expect(schedule.overlaps(screening2)).toBe(false);
	});

	test("should return false for screenings on different dates", () => {
		const schedule = new Schedule([screening1]);

		expect(schedule.overlaps(screening2)).toBe(false);
	});
});

describe("addScreening", () => {
	test("should return a new schedule containing the added screening", () => {
		const schedule = new Schedule([]);
		const result = schedule.addScreening(screening1);

		expect(result.getScreenings()).toStrictEqual([screening1]);
		expect(schedule.getScreenings()).toStrictEqual([]);
	});

	test("should add a screening without overlapping existing screenings", () => {
		const schedule = new Schedule([screening1]);
		const result = schedule.addScreening(screening2);

		expect(result.getScreenings()).toStrictEqual([screening1, screening2]);
	});

	test("should throw an error if the new screening overlaps an existing screening", () => {
		const schedule = new Schedule([screening1]);

		expect(() => schedule.addScreening(overlappingScreening)).toThrow("Screening overlaps with an existing screening.");
	});
});

describe("removeScreening", () => {
	test("should remove a screening that exists in the schedule", () => {
		const schedule = new Schedule([screening1, screening2]);
		const result = schedule.removeScreening(screening1);

		expect(result.getScreenings()).toStrictEqual([screening2]);
		expect(schedule.getScreenings()).toStrictEqual([screening1, screening2]);
	});

	test("should throw an error if the screening does not exist", () => {
		const schedule = new Schedule([screening1]);

		expect(() => schedule.removeScreening(screening2)).toThrow("Screening not found in schedule.");
	});
});

describe("editScreening", () => {
	test("should replace a screening with a non-overlapping screening", () => {
		const schedule = new Schedule([screening1, screening2]);
		const result = schedule.editSchedule(screening1, nonOverlappingScreening);

		expect(result.getScreenings()).toStrictEqual([nonOverlappingScreening, screening2]);
	});

	test("should throw an error if the old screening does not exist", () => {
		const schedule = new Schedule([screening1]);

		expect(() => schedule.editSchedule(screening2, nonOverlappingScreening)).toThrow(
			"Screening not found in schedule.",
		);
	});

	test("should throw an error if the replacement overlaps another screening", () => {
		const schedule = new Schedule([screening1, screening2]);

		expect(() => schedule.editSchedule(screening2, overlappingScreening)).toThrow(
			"Screening overlaps with an existing screening.",
		);
	});
});

describe("getScreeningsByDateRange", () => {
	test("should return screenings within an inclusive date range", () => {
		const schedule = new Schedule([screening1, screening2]);

		const result = schedule.getScreeningsByDateRange(screeningDate1, screeningDate2);

		expect(result).toStrictEqual([screening1, screening2]);
	});

	test("should include screenings when the start and end dates are equal", () => {
		const schedule = new Schedule([screening1, screening2]);

		const result = schedule.getScreeningsByDateRange(screeningDate1, screeningDate1);

		expect(result).toStrictEqual([screening1]);
	});

	test("should return an empty array when no screenings fall in the range", () => {
		const schedule = new Schedule([screening1]);

		const result = schedule.getScreeningsByDateRange(screeningDate2, screeningDate2);

		expect(result).toStrictEqual([]);
	});

	test("should throw an error if the start date is after the end date", () => {
		const schedule = new Schedule([screening1]);

		expect(() => schedule.getScreeningsByDateRange(screeningDate2, screeningDate1)).toThrow(
			"Start date must be before or equal to end date.",
		);
	});
});

describe("generateSchedule", () => {
	test("credits existing in-range bookings and keeps the rest of the draft intact", () => {
		const collection = new ScreeningCollection([screening1, screening2, nonOverlappingScreening]);
		const draft = new Schedule([screening2]);
		const result = generateSchedule(draft, collection, [film1, film2, film2], screeningDate1, screeningDate2);
		expect(result).toEqual({ ok: true, value: new Schedule([screening1, screening2]) });
		const outside = generateSchedule(draft, collection, [film2], screeningDate1, screeningDate1);
		expect(outside).toEqual({ ok: true, value: new Schedule([nonOverlappingScreening, screening2]) });
		expect(draft.getScreenings()).toEqual([screening2]);
	});

	test("backtracks when all showings of the second film clash with the first choice", () => {
		const later = new Screening(5, film1, theatre1, screeningDate1, "Standard", 600, 1000, "https://example.com");
		const second = new Screening(6, film2, theatre2, screeningDate1, "Standard", 150, 1000, "https://example.com");
		const third = new Screening(7, film2, theatre2, screeningDate1, "Standard", 240, 1000, "https://example.com");
		const collection = new ScreeningCollection([screening1, later, second, third]);
		const result = generateSchedule(new Schedule([]), collection, [film1, film2], screeningDate1, screeningDate1);
		expect(result).toEqual({ ok: true, value: new Schedule([second, later]) });
	});

	test("should generate a schedule containing a screening for each selected film", () => {
		const collection = new ScreeningCollection([screening1, screening2]);
		const films: Film[] = [film1, film2];

		const result = generateSchedule(new Schedule([]), collection, films, screeningDate1, screeningDate2);

		expect(result.ok).toBe(true);

		if (result.ok) {
			expect(result.value.getScreenings()).toStrictEqual([screening1, screening2]);
		}
	});

	test("should return an error if a selected film has no available screening", () => {
		const collection = new ScreeningCollection([screening1]);
		const films: Film[] = [film1, film2];

		const result = generateSchedule(new Schedule([]), collection, films, screeningDate1, screeningDate2);

		expect(result).toStrictEqual({
			ok: false,
			error: "Could not generate a valid schedule with the given films and date range.",
		});
	});

	test("should return an error if the start date is after the end date", () => {
		const collection = new ScreeningCollection([screening1, screening2]);
		const films: Film[] = [film1, film2];

		const result = generateSchedule(new Schedule([]), collection, films, screeningDate2, screeningDate1);

		expect(result).toStrictEqual({
			ok: false,
			error: "Start date must be before or equal to end date.",
		});
	});

	test("should return an error if no screenings are available in the date range", () => {
		const collection = new ScreeningCollection([screening1]);
		const films: Film[] = [film1];

		const result = generateSchedule(new Schedule([]), collection, films, screeningDate2, screeningDate2);

		expect(result).toStrictEqual({
			ok: false,
			error: "Could not generate a valid schedule with the given films and date range.",
		});
	});
});
