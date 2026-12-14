import { describe, expect, test } from "vitest";
import { Film } from "../src/model/film";
import { Screening, ScreeningDate } from "../src/model/screening";
import { ScreeningCollection } from "../src/model/screeningCollection";
import { Theatre } from "../src/model/theatre";

// AI GENERATION USED FOR EXAMPLE FILMS, THEATRES AND SCREENINGS.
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
	"https://example.com/tickets/1",
);

const screening2: Screening = new Screening(
	2,
	film2,
	theatre2,
	screeningDate2,
	"Standard",
	90,
	1200,
	"https://example.com/tickets/2",
);

describe("createScreeningCollection", () => {
	test("should create a new ScreeningCollection object with the given screenings", () => {
		const collection = new ScreeningCollection([screening1, screening2]);
		expect(collection).toEqual({ screenings: [screening1, screening2] });
	});
});

describe("filterScreenings", () => {
	test("should filter screenings by film", () => {
		const collection = new ScreeningCollection([screening1, screening2]);

		const filtered = collection.filterScreenings({
			filmID: [film1.getId()],
		});

		expect(filtered).toEqual([screening1]);
	});

	test("should filter screenings by theatre", () => {
		const collection = new ScreeningCollection([screening1, screening2]);

		const filtered = collection.filterScreenings({
			theatreID: [theatre2.getId()],
		});

		expect(filtered).toEqual([screening2]);
	});

	test("should filter screenings by start and end date", () => {
		const collection = new ScreeningCollection([screening1, screening2]);

		const filtered = collection.filterScreenings({
			startDate: screeningDate1,
			endDate: screeningDate1,
		});

		expect(filtered).toEqual([screening1]);
	});

	test("should filter screenings by format", () => {
		const collection = new ScreeningCollection([screening1, screening2]);

		const filtered = collection.filterScreenings({
			format: ["IMAX"],
		});

		expect(filtered).toEqual([screening1]);
	});

	test("should filter screenings by time", () => {
		const collection = new ScreeningCollection([screening1, screening2]);

		const filtered = collection.filterScreenings({
			time: 90,
		});

		expect(filtered).toEqual([screening2]);
	});
});
