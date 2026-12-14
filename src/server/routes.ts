import { type Handler, type HttpRequest, type HttpResponse, type Route, respond } from "./framework/router";
import {
	addNotesToTrip,
	deleteAttendedTrip,
	filterScreenings,
	generateScheduleHandler,
	getHistory,
	getInterestedFilms,
	getMonthlyAnalytics,
	getPosterHandler,
	getSchedule,
	getScheduleByDateRange,
	getScreening,
	getScreenings,
	getSingleMonthlyAnalytics,
	getTrips,
	markFilmInterested,
	markTripAttended,
	markTripBought,
	previewSchedule,
	removeFilmInterest,
	saveDraftSchedule,
} from "./handlers";
import type { AppService } from "./service";
import { getTheatrePreferences, updateTheatrePreferences } from "./theatreHandlers";

// Each edit copies the current log and awaits disk I/O. Serialize that whole
// transaction so two simultaneous edits cannot overwrite one another.
const pending = new WeakMap<AppService, Promise<void>>();
function edit(handler: Handler<AppService>): Handler<AppService> {
	return (request: HttpRequest, service: AppService): Promise<HttpResponse> => {
		const ready = pending.get(service) ?? Promise.resolve();
		const result = ready.then(() => handler(request, service));
		pending.set(
			service,
			result.then(
				() => undefined,
				() => undefined,
			),
		);
		return result;
	};
}

/**
 * The route table mapping routes to handlers. Routes are tried in order
 * and the first match is used. Add a row for each of your endpoints.
 */
export const routes: Route<AppService>[] = [
	{ method: "GET", pattern: "/health", handler: getHealth },
	{ method: "GET", pattern: "/theatre-preferences", handler: getTheatrePreferences },
	{ method: "PUT", pattern: "/theatre-preferences", handler: edit(updateTheatrePreferences) },
	{ method: "GET", pattern: "/films/:filmId/poster", handler: getPosterHandler },
	{ method: "GET", pattern: "/screenings", handler: getScreenings },
	{ method: "GET", pattern: "/screenings/filter", handler: filterScreenings },
	{ method: "GET", pattern: "/screenings/:screeningId", handler: getScreening },
	{ method: "GET", pattern: "/schedule", handler: getSchedule },
	{ method: "GET", pattern: "/schedule/filter", handler: getScheduleByDateRange },
	{ method: "POST", pattern: "/schedule/generate", handler: generateScheduleHandler },
	{ method: "POST", pattern: "/schedule/preview", handler: previewSchedule },
	{ method: "PUT", pattern: "/schedule", handler: edit(saveDraftSchedule) },
	{ method: "GET", pattern: "/interested-films", handler: getInterestedFilms },
	{ method: "POST", pattern: "/interested-films/:filmId", handler: edit(markFilmInterested) },
	{ method: "DELETE", pattern: "/interested-films/:filmId", handler: edit(removeFilmInterest) },
	{ method: "GET", pattern: "/trips", handler: getTrips },
	{ method: "PUT", pattern: "/trips/:screeningId/bought", handler: edit(markTripBought) },
	{ method: "PUT", pattern: "/trips/:screeningId/attended", handler: edit(markTripAttended) },
	{ method: "PUT", pattern: "/trips/:screeningId/notes", handler: edit(addNotesToTrip) },
	{ method: "GET", pattern: "/history", handler: getHistory },
	{ method: "DELETE", pattern: "/history/:screeningId", handler: edit(deleteAttendedTrip) },
	{ method: "GET", pattern: "/analytics/monthly", handler: getMonthlyAnalytics },
	{ method: "GET", pattern: "/analytics/monthly/:year/:month", handler: getSingleMonthlyAnalytics },
];

/**
 * An example handler: GET /health reports the service name. Replace it with
 * your own handlers. A handler checks the request, calls the model in
 * `service`, and returns a response.
 */
export function getHealth(_request: HttpRequest, service: AppService): HttpResponse {
	return respond(200, { ok: true, service: service.name });
}
