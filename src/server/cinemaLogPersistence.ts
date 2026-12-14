import { CinemaLog, type TheatrePreferences } from "../model/cinemaLog";
import { InterestedFilms } from "../model/interestedFilms";
import type { Schedule } from "../model/schedule";
import { ScreeningCollection } from "../model/screeningCollection";
import { Trip, type TripStatus } from "../model/trip";
import { TripCollection } from "../model/tripCollection";
import { type Result } from "../result";
import { readJsonFile, writeJsonFile } from "./persistence";
import { jsonToSchedule, loadSchedule, scheduleToJson } from "./schedulePersistence";

// The dashboard resolves bookings by ID. A reused ID must never silently
// move a saved visit or change its length, venue, admission price or format.
function checkBookings(schedule: Schedule, collection: ScreeningCollection): string | undefined {
	for (const saved of schedule.getScreenings()) {
		const id = saved.getId();
		const current = collection.getScreeningsById(id);
		if (!current) return `Schedule references unknown screening ${id}.`;
		if (
			saved.getFilm().getId() !== current.getFilm().getId() ||
			saved.getFilm().getRuntime() !== current.getFilm().getRuntime() ||
			saved.getTheatre().getId() !== current.getTheatre().getId() ||
			!saved.getScreeningDate().equals(current.getScreeningDate()) ||
			saved.getTime() !== current.getTime() ||
			saved.getPriceCents() !== current.getPriceCents() ||
			saved.getFormat() !== current.getFormat()
		) {
			return `Saved screening ${id} does not match the catalogue.`;
		}
	}
	return undefined;
}

export function cinemaLogToJson(log: CinemaLog): unknown {
	return {
		schedule: scheduleToJson(log.getSchedule()),

		trips: log.getTrips().map((trip) => ({
			screeningId: trip.getScreeningId(),
			status: trip.getStatus(),
			notes: trip.getNotes(),
		})),

		interestedFilmIDs: log.getInterestedFilmIDs(),
		theatrePreferences: log.getTheatrePreferences(),
	};
}

export function jsonToCinemaLog(json: unknown, collection: ScreeningCollection): Result<CinemaLog, string> {
	if (
		typeof json !== "object" ||
		json === null ||
		!("schedule" in json) ||
		!("trips" in json) ||
		!("interestedFilmIDs" in json) ||
		!Array.isArray(json.trips) ||
		!Array.isArray(json.interestedFilmIDs)
	) {
		return {
			ok: false,
			error: "Invalid CinemaLog JSON.",
		};
	}

	const scheduleResult = jsonToSchedule(json.schedule);

	if (!scheduleResult.ok) {
		return { ok: false, error: scheduleResult.error };
	}

	const schedule = scheduleResult.value;
	const mismatch = checkBookings(schedule, collection);
	if (mismatch) return { ok: false, error: mismatch };
	try {
		const trips = restoreTrips(json.trips, schedule, collection);
		const filmIDs = restoreFilmIDs(json.interestedFilmIDs, collection);
		const preferences =
			"theatrePreferences" in json ? restorePreferences(json.theatrePreferences, collection) : undefined;
		return {
			ok: true,
			value: new CinemaLog(schedule, new TripCollection(trips), collection, new InterestedFilms(filmIDs), preferences),
		};
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : String(e),
		};
	}
}

function restorePreferences(value: unknown, collection: ScreeningCollection): TheatrePreferences {
	if (!value || typeof value !== "object" || !("favourites" in value) || !Array.isArray(value.favourites)) {
		throw new Error("Invalid theatre preferences.");
	}
	const ids = new Set(collection.getScreenings().map((s) => s.getTheatre().getId()));
	const valid = (id: unknown): id is number =>
		typeof id === "number" && Number.isSafeInteger(id) && id >= 0 && ids.has(id);
	const favourites: unknown[] = value.favourites;
	if (!favourites.every(valid) || new Set(favourites).size !== favourites.length) {
		throw new Error("Invalid favourite theatres.");
	}
	if (!("home" in value)) return { favourites };
	if (!valid(value.home)) throw new Error("Invalid home theatre.");
	return { favourites, home: value.home };
}

function restoreTrips(items: unknown[], schedule: Schedule, collection: ScreeningCollection): Trip[] {
	const trips: Trip[] = [];
	const seen = new Set<number>();

	for (const item of items) {
		if (typeof item !== "object" || item === null || !("screeningId" in item) || !("status" in item)) {
			throw new Error("Invalid trip data.");
		}

		const id = item.screeningId;
		const status = item.status;
		const notes = "notes" in item ? item.notes : undefined;

		if (typeof id !== "number" || !Number.isInteger(id) || id < 0) {
			throw new Error("Invalid trip screening ID.");
		}

		if (status !== "planned" && status !== "bought" && status !== "attended") {
			throw new Error("Invalid trip status.");
		}

		if (notes !== undefined && typeof notes !== "string") {
			throw new Error("Invalid trip notes.");
		}

		if (seen.has(id)) {
			throw new Error("Duplicate trip ID.");
		}

		if (collection.getScreeningsById(id) === undefined) {
			throw new Error("Trip references unknown screening.");
		}

		const isScheduled = schedule.getScreeningsById(id) !== undefined;

		if (status === "attended" && isScheduled) {
			throw new Error("Attended trip cannot be scheduled.");
		}

		if (status !== "attended" && !isScheduled) {
			throw new Error("Planned or bought trip must be scheduled.");
		}

		seen.add(id);
		trips.push(new Trip(id, status as TripStatus, notes));
	}

	for (const screening of schedule.getScreenings()) {
		const id = screening.getId();

		if (!seen.has(id)) {
			throw new Error("Scheduled screening has no trip.");
		}
	}

	return trips;
}
function restoreFilmIDs(ids: unknown[], collection: ScreeningCollection): number[] {
	const filmIDs: number[] = [];
	const seenFilms = new Set<number>();

	for (const id of ids) {
		if (typeof id !== "number" || !Number.isInteger(id) || id < 0) {
			throw new Error("Invalid interested film ID.");
		}

		const exists = collection.getScreenings().some((screening) => screening.getFilm().getId() === id);

		if (!exists) {
			throw new Error("Interested film not found.");
		}

		if (seenFilms.has(id)) {
			throw new Error("Duplicate interested film ID.");
		}

		seenFilms.add(id);
		filmIDs.push(id);
	}

	return filmIDs;
}
export async function loadCinemaLog(
	path: string,
	collection: ScreeningCollection,
	oldSchedulePath: string,
): Promise<Result<CinemaLog, string>> {
	const result = await readJsonFile(path);

	if (!result.ok) {
		return result;
	}

	if (result.value !== undefined) {
		return jsonToCinemaLog(result.value, collection);
	}

	const oldSchedule = await loadSchedule(oldSchedulePath);

	if (!oldSchedule.ok) {
		return oldSchedule;
	}

	const mismatch = checkBookings(oldSchedule.value, collection);
	if (mismatch) return { ok: false, error: mismatch };
	const trips = oldSchedule.value.getScreenings().map((screening) => new Trip(screening.getId(), "planned"));

	return {
		ok: true,
		value: new CinemaLog(oldSchedule.value, new TripCollection(trips), collection, new InterestedFilms([])),
	};
}

export async function saveCinemaLog(path: string, log: CinemaLog): Promise<Result<void, string>> {
	return await writeJsonFile(path, cinemaLogToJson(log));
}
