import { saveCinemaLog } from "./cinemaLogPersistence";
import { fail, type HttpRequest, type HttpResponse, respond } from "./framework/router";
import type { AppService } from "./service";

export function getTheatrePreferences(_request: HttpRequest, service: AppService): HttpResponse {
	return respond(200, service.cinemaLog.getTheatrePreferences());
}

export async function updateTheatrePreferences(request: HttpRequest, service: AppService): Promise<HttpResponse> {
	const body = request.body;
	if (!body || typeof body !== "object" || !("id" in body) || !("action" in body)) {
		return fail(400, "Provide a theatre ID and action.");
	}
	const { id, action } = body;
	if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 0) {
		return fail(400, "Invalid theatre ID.");
	}
	if (action !== "favourite" && action !== "unfavourite" && action !== "home" && action !== "clearHome") {
		return fail(400, "Invalid theatre action.");
	}
	const proposed = service.cinemaLog.createDraftCopy();
	try {
		proposed.changeTheatrePreference(id, action);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return fail(message === "Theatre not found." ? 404 : 409, message);
	}
	const saved = await saveCinemaLog(service.cinemaLogFilePath, proposed);
	if (!saved.ok) return fail(500, saved.error);
	service.cinemaLog = proposed;
	return respond(200, proposed.getTheatrePreferences());
}
