import { FORMATS, type Format, type ScreeningCriteria, ScreeningDate } from "../model/screening";
import { getPoster } from "../model/tmdb";
import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import type { AppService } from "./service";

export async function getPosterHandler(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const filmID = Number(request.params.filmId);

	if (!Number.isInteger(filmID) || filmID < 0) {
		return fail(400, "Invalid film ID");
	}

	const screening = service.collection.getScreenings().find((s) => s.getFilm().getId() === filmID);

	if (!screening) {
		return fail(404, "Film not found");
	}

	const film = screening.getFilm();

	const result = await getPoster(film.getTitle(), film.getYear());

	if (!result.ok) {
		return fail(500, result.error);
	}

	return respond(200, { posterURL: result.value });
}

export function getScreenings(_request: HttpRequest, service: AppService): HttpResponse {
	const screenings = service.collection.getScreenings();
	return respond(200, screenings);
}

export function getScreening(request: HttpRequest, service: AppService): HttpResponse {
	const screeningId = Number(request.params.screeningId);

	if (!Number.isInteger(screeningId) || screeningId < 0) {
		return fail(400, "Invalid screening ID");
	}

	const screening = service.collection.getScreeningsById(screeningId);
	if (screening === undefined) {
		return fail(404, "Screening not found");
	}

	return respond(200, screening);
}

function parseOptionalInteger(raw: string | undefined, min: number, max: number): number | undefined {
	if (raw === undefined) {
		return undefined;
	}

	if (raw.trim() === "") {
		throw new Error("Numeric filter cannot be empty.");
	}

	const value = Number(raw);

	if (!Number.isInteger(value) || value < min || value > max) {
		throw new Error(`Expected an integer between ${min} and ${max}.`);
	}

	return value;
}

function parseOptionalIDs(raw: string | undefined, name: string): number[] | undefined {
	if (raw === undefined) {
		return undefined;
	}

	const parts = raw.split(",").map((part) => part.trim());
	const ids = parts.map(Number);

	if (parts.some((part) => part === "") || !ids.every((id) => Number.isSafeInteger(id) && id >= 0)) {
		throw new Error(`Invalid ${name} IDs.`);
	}

	return ids;
}

function parseOptionalDate(
	year: string | undefined,
	month: string | undefined,
	day: string | undefined,
): ScreeningDate | undefined {
	if (year === undefined && month === undefined && day === undefined) {
		return undefined;
	}

	if (year === undefined || month === undefined || day === undefined) {
		throw new Error("Provide year, month, and day together.");
	}

	if (year.trim() === "" || month.trim() === "" || day.trim() === "") {
		throw new Error("Date fields cannot be empty.");
	}

	return new ScreeningDate(Number(year), Number(month), Number(day));
}

function parseFilters(q: HttpRequest["query"]): ScreeningCriteria {
	const format = q.format?.split(",").map((value) => value.trim());
	if (format && !format.every((value) => FORMATS.includes(value))) throw new Error("Invalid format.");
	const criteria: ScreeningCriteria = {
		filmID: parseOptionalIDs(q.filmID, "film"),
		theatreID: parseOptionalIDs(q.theatreID, "theatre"),
		format: format as Format[] | undefined,
		time: parseOptionalInteger(q.time, 0, 1439),
		earliestTime: parseOptionalInteger(q.earliestTime, 0, 1439),
		latestTime: parseOptionalInteger(q.latestTime, 0, 1439),
		dayOfWeek: parseOptionalInteger(q.dayOfWeek, 0, 6),
		minRuntime: parseOptionalInteger(q.minRuntime, 1, 10000),
		maxRuntime: parseOptionalInteger(q.maxRuntime, 1, 10000),
		maxPriceCents: parseOptionalInteger(q.maxPriceCents, 0, Number.MAX_SAFE_INTEGER),
		startDate: parseOptionalDate(q.startYear, q.startMonth, q.startDay),
		endDate: parseOptionalDate(q.endYear, q.endMonth, q.endDay),
	};
	const { earliestTime, latestTime, minRuntime, maxRuntime } = criteria;
	if (earliestTime !== undefined && latestTime !== undefined && earliestTime > latestTime) {
		throw new Error("Earliest time cannot be after latest time.");
	}
	if (minRuntime !== undefined && maxRuntime !== undefined && minRuntime > maxRuntime) {
		throw new Error("Minimum runtime cannot exceed maximum runtime.");
	}
	return criteria;
}

export function filterScreenings(request: HttpRequest, service: AppService): HttpResponse {
	try {
		return respond(200, service.collection.filterScreenings(parseFilters(request.query)));
	} catch (error) {
		return fail(400, error instanceof Error ? error.message : "Invalid screening filters.");
	}
}

export * from "./scheduleHandlers";
export * from "./tripHandlers";
