import { ScreeningCollection } from "../model/screeningCollection";
import { type Result } from "../result";
import { readJsonFile, writeJsonFile } from "./persistence";
import { parseScreening } from "./validate";

/** converts a ScreeningCollection to a JSON object that can be saved to a file.
 *
 * @param collection: the collection to convert to JSON
 * @returns unknown
 */
export function collectionToJson(collection: ScreeningCollection): unknown {
	return {
		screenings: collection.getScreenings().map((screening) => {
			const film = screening.getFilm();
			const theatre = screening.getTheatre();
			const date = screening.getScreeningDate();

			return {
				id: screening.getId(),

				film: {
					id: film.getId(),
					title: film.getTitle(),
					year: film.getYear(),
					director: film.getDirector(),
					synopsis: film.getSynopsis(),
					runtime: film.getRuntime(),
					ratings: film.getRatings(),
					genres: film.getGenres(),
				},

				theatre: {
					id: theatre.getId(),
					name: theatre.getName(),
					address: theatre.getAddress(),
					websiteURL: theatre.getWebsiteURL(),
				},

				screeningDate: { year: date.getYear(), month: date.getMonth(), day: date.getDay() },

				format: screening.getFormat(),
				time: screening.getTime(),
				priceCents: screening.getPriceCents(),
				ticketURL: screening.getTicketURL(),
			};
		}),
	};
}

/** converts a JSON object to a ScreeningCollection. The JSON must have the same structure as the output of `collectionToJson`.
 *
 * @param json the JSON to convert to a screening collectiom
 * @returns the converted ScreeningCollection or an error
 */

export function jsonToCollection(json: unknown): Result<ScreeningCollection, string> {
	if (typeof json !== "object" || json === null || !("screenings" in json) || !Array.isArray(json.screenings)) {
		return { ok: false, error: "Invalid JSON: expected an object with a 'screenings' array" };
	}

	try {
		const screenings = json.screenings.map(parseScreening);
		return { ok: true, value: new ScreeningCollection(screenings) };
	} catch (e) {
		return { ok: false, error: String(e) };
	}
}

/** Loads a ScreeningCollection from a JSON file.
 *
 * @param path the path of the file
 * @returns the ScreeningCollection loaded from the file, or an error if the file could not be read or parsed
 *
 */
export async function loadScreeningCollection(path: string): Promise<Result<ScreeningCollection, string>> {
	const readResult = await readJsonFile(path);
	if (!readResult.ok) {
		return { ok: false, error: readResult.error };
	}
	if (readResult.value === undefined) {
		return { ok: true, value: new ScreeningCollection([]) };
	}
	return jsonToCollection(readResult.value);
}

/** Saves a ScreeningCollection to a JSON file.
 *
 * @param path the path to the JSON file
 * @param collection the Screening collection to save
 * @returns a promise resolving to the result of the save operation
 */

export async function saveScreeningCollection(
	path: string,
	collection: ScreeningCollection,
): Promise<Result<void, string>> {
	const json = collectionToJson(collection);
	return await writeJsonFile(path, json);
}
