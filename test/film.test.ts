import { describe, expect, test } from "vitest";
import { createRating, Film } from "../src/model/film";

const ratings = [createRating("Rotten Tomatoes", 90, 100), createRating("IMDB", 8.5, 10)];
const genres = ["Action", "Adventure"];

describe("createRating", () => {
	test("should create a new Rating object with the given source, score, and scale", () =>
		expect(createRating("Rotten Tomatoes", 90, 100)).toEqual({ source: "Rotten Tomatoes", score: 90, scale: 100 })),
		test("should create a new Rating object with the given source, score, and scale (different values)", () =>
			expect(createRating("Letterboxd", 4.3, 5)).toEqual({ source: "Letterboxd", score: 4.3, scale: 5 }));
});

// AI GENERATION USED FOR EXAMPLE FILMS
describe("createFilm", () => {
	test("should create a new Film object with the given id, title, year, director, synopsis, runtime, ratings, and genres", () => {
		const result = new Film(
			1,
			"Inception",
			2010,
			"Christopher Nolan",
			"A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
			148,
			ratings,
			genres,
		);
		expect(result).to.deep.equal({
			id: 1,
			title: "Inception",
			year: 2010,
			director: "Christopher Nolan",
			synopsis:
				"A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
			runtime: 148,
			ratings,
			genres,
		});
	}),
		test("should return an error if the runtime is not a positive number", () => {
			expect(
				() =>
					new Film(
						1,
						"Inception",
						2010,
						"Christopher Nolan",
						"A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
						-148,
						ratings,
						genres,
					),
			).toThrowError("Invalid film runtime. Must be a positive whole number.");
		}),
		test("should return an error if the runtime is not a whole number", () => {
			expect(
				() =>
					new Film(
						1,
						"Inception",
						2010,
						"Christopher Nolan",
						"A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
						148.5,
						ratings,
						genres,
					),
			).toThrowError("Invalid film runtime. Must be a positive whole number.");
		});
});
