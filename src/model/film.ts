/** A type representing a film rating.
 * Includes a source (e.g. "Rotten Tomatoes", "IMDB", etc.), a score (e.g. 8.5, 90, etc.), and a scale (e.g. 10, 100, etc.)
 */
type Rating = {
	readonly source: string;
	readonly score: number;
	readonly scale: number;
};

/**
 * A type representing a film.
 * Includes an id, title, year, director, synopsis, runtime(min), ratings, and genres.
 * INVARIANTS: Runtime must be a positive whole number.
 */
export class Film {
	private id: number;
	private title: string;
	private year: number;
	private director: string;
	private synopsis: string;
	private runtime: number;
	private ratings: Rating[];
	private genres: string[];

	/** Creates a new Film object with the given id, title, year, director, synopsis, runtime, ratings, and genres.
	 *
	 * INVARIANTS: Runtime must be a positive whole number.
	 *
	 * @param id: The id of the film
	 * @param title: The title of the film
	 * @param year: The year the film was released
	 * @param director: The director of the film
	 * @param synopsis: A brief summary of the film's plot
	 * @param runtime: The runtime of the film in minutes
	 * @param ratings: An array of ratings for the film
	 * @param genres: An array of genres for the film
	 * @returns A new Film object or error if the runtime is not a positive whole number
	 */

	public constructor(
		id: number,
		title: string,
		year: number,
		director: string,
		synopsis: string,
		runtime: number,
		ratings: Rating[],
		genres: string[],
	) {
		if (runtime <= 0 || runtime % 1 !== 0) {
			throw new Error("Invalid film runtime. Must be a positive whole number.");
		}
		this.id = id;
		this.title = title;
		this.year = year;
		this.director = director;
		this.synopsis = synopsis;
		this.runtime = runtime;
		this.ratings = ratings.map((r) => ({ ...r }));
		this.genres = [...genres];
	}

	public getId(): number {
		return this.id;
	}

	public getTitle(): string {
		return this.title;
	}

	public getYear(): number {
		return this.year;
	}

	public getDirector(): string {
		return this.director;
	}

	public getSynopsis(): string {
		return this.synopsis;
	}

	public getRuntime(): number {
		return this.runtime;
	}
	public getRatings(): Rating[] {
		return this.ratings.map((r) => ({ ...r }));
	}

	public getGenres(): string[] {
		return [...this.genres];
	}
}

/** Creates a new Rating object with the given source, score, and scale.
 *
 * @param source: The source of the rating (e.g. "Rotten Tomatoes", "IMDB", etc.)
 * @param score: The score of the rating (e.g. 8.5, 90, etc.)
 * @param scale: The scale of the rating (e.g. 10, 100, etc.)
 * @returns A new Rating object
 */

export function createRating(source: string, score: number, scale: number): Rating {
	return {
		source,
		score,
		scale,
	};
}
