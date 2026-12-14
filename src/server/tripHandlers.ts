import { saveCinemaLog } from "./cinemaLogPersistence";
import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import type { AppService } from "./service";
export function getInterestedFilms(request: HttpRequest, service: AppService): HttpResponse {
	const interestedFilmIDs = service.cinemaLog.getInterestedFilmIDs();

	const seen = new Set<number>();

	const interestedFilms = service.collection
		.getScreenings()
		.map((screening) => screening.getFilm())
		.filter((film) => {
			if (!interestedFilmIDs.includes(film.getId()) || seen.has(film.getId())) {
				return false;
			}

			seen.add(film.getId());
			return true;
		});
	return respond(200, interestedFilms);
}

export async function markFilmInterested(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const filmId = Number(request.params.filmId);

	if (!Number.isInteger(filmId) || filmId < 0) {
		return fail(400, "Invalid film ID");
	}

	const proposedLog = service.cinemaLog.createDraftCopy();

	try {
		proposedLog.markFilmInterested(filmId);
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		if (message === "Film not found.") {
			return fail(404, message);
		}

		return fail(409, message);
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, service.cinemaLog.getInterestedFilmIDs());
}

export async function removeFilmInterest(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const filmId = Number(request.params.filmId);

	if (!Number.isInteger(filmId) || filmId < 0) {
		return fail(400, "Invalid film ID");
	}

	const proposedLog = service.cinemaLog.createDraftCopy();

	try {
		proposedLog.removeFilmInterest(filmId);
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		if (message === "Film not found.") {
			return fail(404, message);
		}

		return fail(409, message);
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, service.cinemaLog.getInterestedFilmIDs());
}

export function getTrips(request: HttpRequest, service: AppService): HttpResponse {
	const trips = service.cinemaLog.getTrips();
	return respond(200, trips);
}

export async function markTripBought(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const screeningId = Number(request.params.screeningId);

	if (!Number.isInteger(screeningId) || screeningId < 0) {
		return fail(400, "Invalid screening ID");
	}

	const proposedLog = service.cinemaLog.createDraftCopy();

	try {
		proposedLog.markBought(screeningId);
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		if (message === "Screening not found.") {
			return fail(404, message);
		}

		return fail(409, message);
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, service.cinemaLog.getTrip(screeningId));
}

export async function markTripAttended(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const screeningId = Number(request.params.screeningId);

	const body = request.body;

	if (body !== undefined && (typeof body !== "object" || body === null || Array.isArray(body))) {
		return fail(400, "Invalid request body.");
	}
	let notes: string | undefined;

	if (body !== undefined && "notes" in body) {
		if (typeof body.notes !== "string" || body.notes.length > 280) {
			return fail(400, "Notes must be a string with at most 280 characters.");
		}

		notes = body.notes;
	}

	if (!Number.isInteger(screeningId) || screeningId < 0) {
		return fail(400, "Invalid screening ID");
	}

	const proposedLog = service.cinemaLog.createDraftCopy();

	try {
		proposedLog.markAttended(screeningId, new Date(), notes);
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		if (message === "Screening not found.") {
			return fail(404, message);
		}

		return fail(409, message);
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, service.cinemaLog.getTrip(screeningId));
}

export async function addNotesToTrip(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const screeningId = Number(request.params.screeningId);

	if (!Number.isInteger(screeningId) || screeningId < 0) {
		return fail(400, "Invalid screening ID");
	}

	const body = request.body;

	if (body !== undefined && (typeof body !== "object" || body === null || Array.isArray(body))) {
		return fail(400, "Invalid request body.");
	}
	let notes: string | undefined;

	if (body !== undefined && "notes" in body) {
		if (typeof body.notes !== "string" || body.notes.length > 280) {
			return fail(400, "Notes must be a string with at most 280 characters.");
		}

		notes = body.notes;
	}

	const proposedLog = service.cinemaLog.createDraftCopy();

	try {
		const trip = proposedLog.getTrip(screeningId);

		if (trip === undefined) {
			return fail(404, "Trip not found.");
		}

		if (notes === undefined) return fail(400, "Provide a notes string.");
		trip.setNotes(notes);
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		if (message === "Screening not found.") {
			return fail(404, message);
		}

		return fail(409, message);
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, service.cinemaLog.getTrip(screeningId));
}

export function getHistory(request: HttpRequest, service: AppService): HttpResponse {
	const history = service.cinemaLog.getHistory();
	return respond(200, history);
}

export function getMonthlyAnalytics(request: HttpRequest, service: AppService): HttpResponse {
	return respond(200, service.cinemaLog.getMonthlyAnalytics());
}

export function getSingleMonthlyAnalytics(request: HttpRequest, service: AppService): HttpResponse {
	const year = Number(request.params.year);
	const month = Number(request.params.month);

	if (!Number.isInteger(year) || year < 1) {
		return fail(400, "Invalid year");
	}

	if (!Number.isInteger(month) || month < 1 || month > 12) {
		return fail(400, "Invalid month");
	}

	return respond(
		200,
		service.cinemaLog.getMonthlyAnalytics().filter((summary) => summary.year === year && summary.month === month),
	);
}

export async function deleteAttendedTrip(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const screeningId = Number(request.params.screeningId);

	if (!Number.isInteger(screeningId) || screeningId < 0) {
		return fail(400, "Invalid screening ID");
	}

	const proposedLog = service.cinemaLog.createDraftCopy();

	try {
		proposedLog.deleteAttended(screeningId);
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		if (message === "Attended trip not found.") {
			return fail(404, message);
		}
		return fail(409, message);
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, { screeningId });
}
