import type { Result } from "../result";
import { buildScreeningQuery, type ScreeningFilters } from "../view/screeningFilters";

import type {
	FetchLike,
	FilmData,
	GenerateScheduleRequest,
	MonthlySummaryData,
	ScreeningData,
	TheatreAction,
	TheatrePreferences,
	TripData,
} from "./apiTypes";

export type * from "./apiTypes";

import { fieldsOf, numberField, toFilm, toList, toMonthlySummary, toScreening, toTrip } from "./responseParsers";

// --- talking to the service ---------------------------------------

async function bodyOf(response: Response): Promise<unknown> {
	try {
		return await response.json();
	} catch {
		return undefined;
	}
}

function failureMessage(status: number, body: unknown): string {
	const fields = fieldsOf(body);
	if (fields !== undefined && typeof fields.error === "string") {
		return fields.error;
	}
	return "the movie service answered with status " + status;
}

async function getJson(fetchLike: FetchLike, url: string): Promise<Result<unknown, string>> {
	try {
		const response = await fetchLike(url);
		const body = await bodyOf(response);
		if (response.ok === false) {
			return { ok: false, error: failureMessage(response.status, body) };
		}
		return { ok: true, value: body };
	} catch (error) {
		return { ok: false, error: "could not reach the movie service: " + String(error) };
	}
}

async function sendJson(
	fetchLike: FetchLike,
	url: string,
	method: "POST" | "PUT" | "DELETE",
	data?: unknown,
): Promise<Result<unknown, string>> {
	try {
		const response = await fetchLike(url, {
			method,
			headers: { "Content-Type": "application/json" },
			body: data === undefined ? undefined : JSON.stringify(data),
		});

		const body = await bodyOf(response);

		if (!response.ok) {
			return { ok: false, error: failureMessage(response.status, body) };
		}

		return { ok: true, value: body };
	} catch (e) {
		return { ok: false, error: String(e) };
	}
}

// --- endpoints ---------------------------------------
function isTheatreId(id: unknown): id is number {
	return typeof id === "number" && Number.isSafeInteger(id) && id >= 0;
}

function toTheatrePreferences(value: unknown): Result<TheatrePreferences, string> {
	const { favourites, home } = fieldsOf(value) ?? {};
	if (
		!Array.isArray(favourites) ||
		!favourites.every(isTheatreId) ||
		new Set(favourites).size !== favourites.length ||
		(home !== undefined && !isTheatreId(home))
	) {
		return { ok: false, error: "Invalid theatre preferences." };
	}
	return { ok: true, value: home === undefined ? { favourites } : { favourites, home } };
}

export async function getTheatrePreferences(fetchLike: FetchLike): Promise<Result<TheatrePreferences, string>> {
	const response = await getJson(fetchLike, "theatre-preferences");
	return response.ok ? toTheatrePreferences(response.value) : response;
}

export async function changeTheatre(
	fetchLike: FetchLike,
	id: number,
	action: TheatreAction,
): Promise<Result<TheatrePreferences, string>> {
	const response = await sendJson(fetchLike, "theatre-preferences", "PUT", { id, action });
	return response.ok ? toTheatrePreferences(response.value) : response;
}

export async function getScreenings(fetchLike: FetchLike): Promise<Result<ScreeningData[], string>> {
	const body = await getJson(fetchLike, "screenings");
	if (body.ok === false) {
		return body;
	}
	return toList(body.value, toScreening);
}

export async function getPoster(fetchLike: FetchLike, filmId: number): Promise<Result<string | undefined, string>> {
	const body = await getJson(fetchLike, "films/" + filmId + "/poster");

	if (body.ok === false) {
		return body;
	}

	const fields = fieldsOf(body.value);
	if (fields === undefined) {
		return { ok: false, error: "expected a poster object" };
	}

	if (fields.posterURL === undefined) {
		return { ok: true, value: undefined };
	}

	if (typeof fields.posterURL !== "string") {
		return { ok: false, error: "expected a string for posterURL" };
	}

	return { ok: true, value: fields.posterURL };
}

export async function getInterestedFilms(fetchLike: FetchLike): Promise<Result<FilmData[], string>> {
	const body = await getJson(fetchLike, "interested-films");

	if (!body.ok) {
		return body;
	}

	return toList(body.value, toFilm);
}

export async function addInterestedFilm(fetchLike: FetchLike, filmId: number): Promise<Result<number[], string>> {
	const body = await sendJson(fetchLike, "interested-films/" + filmId, "POST");

	if (body.ok === false) {
		return body;
	}

	return toList(body.value, (item) => {
		if (typeof item !== "number" || !Number.isInteger(item)) {
			return { ok: false, error: "Invalid film ID" };
		}
		return { ok: true, value: item };
	});
}

export async function removeInterestedFilm(fetchLike: FetchLike, filmId: number): Promise<Result<number[], string>> {
	const body = await sendJson(fetchLike, "interested-films/" + filmId, "DELETE");

	if (body.ok === false) {
		return body;
	}

	return toList(body.value, (item) => {
		if (typeof item !== "number" || !Number.isInteger(item)) {
			return { ok: false, error: "Invalid film ID" };
		}
		return { ok: true, value: item };
	});
}

export async function getSchedule(fetchLike: FetchLike): Promise<Result<ScreeningData[], string>> {
	const body = await getJson(fetchLike, "schedule");

	if (!body.ok) {
		return body;
	}

	return toList(body.value, toScreening);
}

export async function previewSchedule(
	fetchLike: FetchLike,
	screeningIDs: number[],
): Promise<Result<ScreeningData[], string>> {
	const body = await sendJson(fetchLike, "schedule/preview", "POST", { screeningIDs });

	if (!body.ok) {
		return body;
	}

	return toList(body.value, toScreening);
}

export async function generateSchedule(
	fetchLike: FetchLike,
	request: GenerateScheduleRequest,
): Promise<Result<ScreeningData[], string>> {
	const body = await sendJson(fetchLike, "schedule/generate", "POST", request);

	if (!body.ok) {
		return body;
	}

	return toList(body.value, toScreening);
}

export async function saveSchedule(
	fetchLike: FetchLike,
	screeningIDs: number[],
): Promise<Result<ScreeningData[], string>> {
	const body = await sendJson(fetchLike, "schedule", "PUT", { screeningIDs });

	if (!body.ok) {
		return body;
	}

	return toList(body.value, toScreening);
}

export async function getFilteredScreenings(
	fetchLike: FetchLike,
	filters: ScreeningFilters,
): Promise<Result<ScreeningData[], string>> {
	const query = buildScreeningQuery(filters);

	const url = query ? `screenings/filter?${query}` : "screenings/filter";

	const result = await getJson(fetchLike, url);

	if (!result.ok) {
		return result;
	}

	const parsed = toList(result.value, toScreening);

	if (!parsed.ok) {
		return parsed;
	}

	const title = filters.filmTitle?.trim().toLowerCase();

	return {
		ok: true,
		value: title ? parsed.value.filter((s) => s.film.title.toLowerCase().includes(title)) : parsed.value,
	};
}

export async function getTrips(fetchLike: FetchLike): Promise<Result<TripData[], string>> {
	const result = await getJson(fetchLike, "trips");

	if (!result.ok) return result;

	return toList(result.value, toTrip);
}

export async function markBought(fetchLike: FetchLike, screeningId: number): Promise<Result<TripData, string>> {
	const result = await sendJson(fetchLike, `trips/${screeningId}/bought`, "PUT");

	if (!result.ok) return result;

	return toTrip(result.value);
}

export async function markAttended(fetchLike: FetchLike, screeningId: number): Promise<Result<TripData, string>> {
	const result = await sendJson(fetchLike, `trips/${screeningId}/attended`, "PUT");

	if (!result.ok) return result;

	return toTrip(result.value);
}

export async function updateTripNotes(
	fetchLike: FetchLike,
	screeningId: number,
	notes: string,
): Promise<Result<TripData, string>> {
	const result = await sendJson(fetchLike, `trips/${screeningId}/notes`, "PUT", { notes });

	if (!result.ok) return result;

	return toTrip(result.value);
}

export async function deleteHistory(fetchLike: FetchLike, screeningId: number): Promise<Result<number, string>> {
	const result = await sendJson(fetchLike, `history/${screeningId}`, "DELETE");

	if (!result.ok) return result;

	const fields = fieldsOf(result.value);

	if (fields === undefined) {
		return { ok: false, error: "Expected a history deletion object." };
	}

	return numberField(fields, "screeningId");
}

export async function getHistory(fetchLike: FetchLike): Promise<Result<TripData[], string>> {
	const result = await getJson(fetchLike, "history");

	if (!result.ok) return result;

	return toList(result.value, toTrip);
}

export async function getMonthlyAnalytics(fetchLike: FetchLike): Promise<Result<MonthlySummaryData[], string>> {
	const result = await getJson(fetchLike, "analytics/monthly");

	if (!result.ok) return result;

	return toList(result.value, toMonthlySummary);
}
