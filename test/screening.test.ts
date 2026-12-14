import { describe, expect, test } from "vitest";
import { createRating, Film } from "../src/model/film";
import { Screening, ScreeningDate } from "../src/model/screening";
import { Theatre } from "../src/model/theatre";

const ratings = [createRating("Rotten Tomatoes", 90, 100), createRating("IMDB", 8.5, 10)];
const genres = ["Action", "Adventure"];
const film: Film = new Film(1, "Sinners", 2025, "Ryan Coogler", "", 120, ratings, genres);

const theatre: Theatre = new Theatre(1, "Theatre 1", "Location 1", "https://www.theatre1.com");
const screeningDate: ScreeningDate = new ScreeningDate(2025, 7, 15);

describe("createScreeningDate", () => {
	test("should create a new ScreeningDate object with the given year, month, and day", () => {
		const result = new ScreeningDate(2025, 7, 15);
		expect(result).to.deep.equal({ year: 2025, month: 7, day: 15 });
	}),
		test("should return an error if the month is less than 1", () => {
			expect(() => new ScreeningDate(2025, 0, 15)).toThrow("Invalid screening date. Month must be between 1 and 12.");
		}),
		test("should return an error if the month is greater than 12", () => {
			expect(() => new ScreeningDate(2025, 13, 15)).toThrow("Invalid screening date. Month must be between 1 and 12.");
		}),
		test("should return an error if the day is less than 1", () => {
			expect(() => new ScreeningDate(2025, 7, 0)).toThrow("Invalid screening date. Day must be between 1 and 31.");
		}),
		test("should return an error if the day is greater than 31", () => {
			expect(() => new ScreeningDate(2025, 7, 32)).toThrow("Invalid screening date. Day must be between 1 and 31.");
		});
});

describe("Screening", () => {
	test("should create a new Screening object with the given details", () => {
		const result = new Screening(1, film, theatre, screeningDate, "IMAX", 120, 1500, "https://www.ticketurl.com");

		expect(result.getId()).to.equal(1);
		expect(result.getFilm()).to.equal(film);
		expect(result.getTheatre()).to.equal(theatre);
		expect(result.getScreeningDate()).to.equal(screeningDate);
		expect(result.getFormat()).to.equal("IMAX");
		expect(result.getTime()).to.equal(120);
		expect(result.getPriceCents()).to.equal(1500);
		expect(result.getTicketURL()).to.equal("https://www.ticketurl.com");
	});

	test("should allow a screening time of 0", () => {
		const result = new Screening(1, film, theatre, screeningDate, "IMAX", 0, 1500, "https://www.ticketurl.com");

		expect(result.getTime()).to.equal(0);
	});

	test("should allow a screening time of 1439", () => {
		const result = new Screening(1, film, theatre, screeningDate, "IMAX", 1439, 1500, "https://www.ticketurl.com");

		expect(result.getTime()).to.equal(1439);
	});

	test("should throw an error if the time is less than 0", () => {
		expect(
			() => new Screening(1, film, theatre, screeningDate, "IMAX", -1, 1500, "https://www.ticketurl.com"),
		).to.throw("Invalid screening time. Must be between 0 and 1439 minutes since midnight.");
	});

	test("should throw an error if the time is greater than or equal to 1440", () => {
		expect(
			() => new Screening(1, film, theatre, screeningDate, "IMAX", 1440, 1500, "https://www.ticketurl.com"),
		).to.throw("Invalid screening time. Must be between 0 and 1439 minutes since midnight.");
	});

	test("should throw an error if the price is less than 0", () => {
		expect(() => new Screening(1, film, theatre, screeningDate, "IMAX", 120, -1, "https://www.ticketurl.com")).to.throw(
			"Invalid screening price. Must be a non-negative number.",
		);
	});

	test("should allow a price of 0", () => {
		const result = new Screening(1, film, theatre, screeningDate, "IMAX", 120, 0, "https://www.ticketurl.com");

		expect(result.getPriceCents()).to.equal(0);
	});
});
