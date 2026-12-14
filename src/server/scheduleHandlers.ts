import { generateSchedule } from "../model/schedule";
import { ScreeningDate } from "../model/screening";
import { ScreeningCollection } from "../model/screeningCollection";
import { saveCinemaLog } from "./cinemaLogPersistence";
import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import type { AppService } from "./service";
export function getSchedule(request: HttpRequest, service: AppService): HttpResponse {
	const schedule = service.cinemaLog.getSchedule().getScreenings();
	return respond(200, schedule);
}

export function getScheduleByDateRange(request: HttpRequest, service: AppService): HttpResponse {
	const raw = [
		request.query.startYear,
		request.query.startMonth,
		request.query.startDay,
		request.query.endYear,
		request.query.endMonth,
		request.query.endDay,
	];

	if (raw.some((value) => value === undefined)) {
		return fail(400, "Start and end dates are required.");
	}

	if (raw.some((value) => value === "")) {
		return fail(400, "Date parameters must not be empty.");
	}

	const values = raw.map(Number);

	if (!values.every(Number.isInteger)) {
		return fail(400, "Date parameters must be integers.");
	}

	const [sy, sm, sd, ey, em, ed] = values;

	try {
		const startDate = new ScreeningDate(sy, sm, sd);
		const endDate = new ScreeningDate(ey, em, ed);

		if (endDate.isBefore(startDate)) {
			return fail(400, "End date must be on or after start date.");
		}

		const screenings = service.cinemaLog.getSchedule().getScreeningsByDateRange(startDate, endDate);

		return respond(200, screenings);
	} catch (e) {
		return fail(400, e instanceof Error ? e.message : String(e));
	}
}

// AI ADVICE WAS USED FOR THE SAVING FEATUES
export async function saveDraftSchedule(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const body = request.body;

	if (
		typeof body !== "object" ||
		body === null ||
		!("screeningIDs" in body) ||
		!Array.isArray(body.screeningIDs) ||
		!body.screeningIDs.every((id: unknown) => typeof id === "number" && Number.isInteger(id) && id >= 0)
	) {
		return fail(400, "Expected an array of screening IDs.");
	}

	const screeningIDs: number[] = body.screeningIDs;

	let proposedLog;

	try {
		const proposedSchedule = service.cinemaLog.buildSchedule(screeningIDs);

		proposedLog = service.cinemaLog.createDraftCopy();

		proposedLog.commitSchedule(proposedSchedule);
	} catch (e) {
		return fail(409, e instanceof Error ? e.message : String(e));
	}

	const saveResult = await saveCinemaLog(service.cinemaLogFilePath, proposedLog);

	if (!saveResult.ok) {
		return fail(500, saveResult.error);
	}

	service.cinemaLog = proposedLog;

	return respond(200, service.cinemaLog.getSchedule().getScreenings());
}

function validIDs(value: unknown): value is number[] {
	return Array.isArray(value) && value.every((id) => Number.isSafeInteger(id) && id >= 0);
}

function requestDate(year: unknown, month: unknown, day: unknown): ScreeningDate {
	if (typeof year !== "number" || typeof month !== "number" || typeof day !== "number") {
		throw new Error("Date parameters must be integers.");
	}
	return new ScreeningDate(year, month, day);
}

export function generateScheduleHandler(request: HttpRequest, service: AppService): HttpResponse {
	if (!request.body || typeof request.body !== "object") return fail(400, "Request body must be an object.");
	const body = request.body as Record<string, unknown>;
	const { filmIDs, screeningIDs } = body;
	if (!validIDs(filmIDs) || !filmIDs.length || new Set(filmIDs).size !== filmIDs.length) {
		return fail(400, "Select at least one film and select each film only once.");
	}
	let starting = service.cinemaLog.getSchedule();
	if (screeningIDs !== undefined) {
		if (!validIDs(screeningIDs)) return fail(400, "Expected valid screening IDs.");
		try {
			starting = service.cinemaLog.buildSchedule(screeningIDs);
		} catch (error) {
			return fail(409, error instanceof Error ? error.message : String(error));
		}
	}
	try {
		const start = requestDate(body.startYear, body.startMonth, body.startDay);
		const end = requestDate(body.endYear, body.endMonth, body.endDay);
		if (end.isBefore(start)) return fail(400, "End date must be on or after start date.");
		const all = service.collection.getScreenings();
		const films = filmIDs.map((id) => {
			const match = all.find((s) => s.getFilm().getId() === id);
			if (!match) throw new Error("Film with ID " + id + " was not found.");
			return match.getFilm();
		});
		const now = new Date();
		const upcoming = new ScreeningCollection(all.filter((s) => !service.cinemaLog.hasStarted(s, now)));
		const result = generateSchedule(starting, upcoming, films, start, end);
		return result.ok ? respond(200, result.value.getScreenings()) : fail(409, result.error);
	} catch (error) {
		return fail(400, error instanceof Error ? error.message : String(error));
	}
}

export function previewSchedule(request: HttpRequest, service: AppService): HttpResponse {
	const body = request.body;

	if (
		typeof body !== "object" ||
		body === null ||
		!("screeningIDs" in body) ||
		!Array.isArray(body.screeningIDs) ||
		!body.screeningIDs.every((id: unknown) => typeof id === "number" && Number.isInteger(id) && id >= 0)
	) {
		return fail(400, "Expected an array of screening IDs.");
	}

	try {
		const proposed = service.cinemaLog.buildSchedule(body.screeningIDs);

		return respond(200, proposed.getScreenings());
	} catch (e) {
		return fail(409, e instanceof Error ? e.message : String(e));
	}
}
