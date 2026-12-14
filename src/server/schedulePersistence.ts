import { Schedule } from "../model/schedule";
import { type Result } from "../result";
import { readJsonFile, writeJsonFile } from "./persistence";
import { parseScreening } from "./validate";

/** converts a schedule to a JSON object that can be saved to a file.
 *
 * @param schedule: the schedule to convert to JSON
 * @returns unknown
 */
export function scheduleToJson(schedule: Schedule): unknown {
	return {
		screenings: schedule.getScreenings().map((screening) => {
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

export function jsonToSchedule(json: unknown): Result<Schedule, string> {
	if (typeof json !== "object" || json === null || !("screenings" in json) || !Array.isArray(json.screenings)) {
		return { ok: false, error: "Invalid JSON: expected an object with a 'screenings' array" };
	}
	try {
		let schedule = new Schedule([]);
		for (const item of json.screenings) {
			schedule = schedule.addScreening(parseScreening(item));
		}
		return { ok: true, value: schedule };
	} catch (error) {
		return { ok: false, error: String(error) };
	}
}

/** Loads a Schedule from a JSON file.
 *
 * @param path the path of the file
 * @returns the Schedule loaded from the file, or an error if the file could not be read or parsed
 *
 */
export async function loadSchedule(path: string): Promise<Result<Schedule, string>> {
	const readResult = await readJsonFile(path);
	if (!readResult.ok) {
		return { ok: false, error: readResult.error };
	}
	if (readResult.value === undefined) {
		return { ok: true, value: new Schedule([]) };
	}
	return jsonToSchedule(readResult.value);
}

/** Saves a Schedule to a JSON file.
 *
 * @param path the path to the JSON file
 * @param schedule the Schedule to save
 * @returns a promise resolving to the result of the save operation
 */

export async function saveSchedule(path: string, schedule: Schedule): Promise<Result<void, string>> {
	const json = scheduleToJson(schedule);
	return await writeJsonFile(path, json);
}
