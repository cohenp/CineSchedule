import type { Result } from "../result";
import type {
	FilmData,
	MonthlySummaryData,
	RatingData,
	ScreeningData,
	ScreeningDateData,
	TheatreData,
	TripData,
} from "./apiTypes";
export function fieldsOf(value: unknown): Record<string, unknown> | undefined {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return undefined;
	}
	return Object.fromEntries(Object.entries(value));
}

function stringField(fields: Record<string, unknown>, name: string): Result<string, string> {
	const value = fields[name];
	if (typeof value !== "string") {
		return { ok: false, error: "expected a string for " + name };
	}
	return { ok: true, value: value };
}

export function numberField(fields: Record<string, unknown>, name: string): Result<number, string> {
	const value = fields[name];
	if (typeof value !== "number" || Number.isFinite(value) === false) {
		return { ok: false, error: "expected a number for " + name };
	}
	return { ok: true, value: value };
}

function toRating(value: unknown): Result<RatingData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "expected a rating object" };
	}
	const source = stringField(fields, "source");
	const score = numberField(fields, "score");
	const scale = numberField(fields, "scale");
	if (!source.ok) return source;
	if (!score.ok) return score;
	if (!scale.ok) return scale;
	return { ok: true, value: { source: source.value, score: score.value, scale: scale.value } };
}

export function toFilm(value: unknown): Result<FilmData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "expected a film object" };
	}
	const id = numberField(fields, "id");
	const title = stringField(fields, "title");
	const year = numberField(fields, "year");
	const director = stringField(fields, "director");
	const synopsis = stringField(fields, "synopsis");
	const runtime = numberField(fields, "runtime");
	const ratings = toList(fields.ratings, toRating);
	const genres = toList(fields.genres, (item) => {
		if (typeof item !== "string") {
			return { ok: false, error: "expected a string for genre" };
		}
		return { ok: true, value: item };
	});

	if (!id.ok) return id;
	if (!title.ok) return title;
	if (!year.ok) return year;
	if (!director.ok) return director;
	if (!synopsis.ok) return synopsis;
	if (!runtime.ok) return runtime;
	if (!ratings.ok) return ratings;
	if (!genres.ok) return genres;

	return {
		ok: true,
		value: {
			id: id.value,
			title: title.value,
			year: year.value,
			director: director.value,
			synopsis: synopsis.value,
			runtime: runtime.value,
			ratings: ratings.value,
			genres: genres.value,
		},
	};
}

function toTheatre(value: unknown): Result<TheatreData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "expected a theatre object" };
	}

	const id = numberField(fields, "id");
	const name = stringField(fields, "name");
	const address = stringField(fields, "address");
	const websiteURL = stringField(fields, "websiteURL");

	if (!id.ok) return id;
	if (!name.ok) return name;
	if (!address.ok) return address;
	if (!websiteURL.ok) return websiteURL;

	return { ok: true, value: { id: id.value, name: name.value, address: address.value, websiteURL: websiteURL.value } };
}

function toScreeningDate(value: unknown): Result<ScreeningDateData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "expected a screening date object" };
	}

	const year = numberField(fields, "year");
	const month = numberField(fields, "month");
	const day = numberField(fields, "day");

	if (!year.ok) return year;

	if (!month.ok) return month;

	if (!day.ok) return day;

	return { ok: true, value: { year: year.value, month: month.value, day: day.value } };
}

export function toScreening(value: unknown): Result<ScreeningData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "expected a screening object" };
	}

	const id = numberField(fields, "id");
	const film = toFilm(fields.film);
	const theatre = toTheatre(fields.theatre);
	const screeningDate = toScreeningDate(fields.screeningDate);
	const format = stringField(fields, "format");
	const time = numberField(fields, "time");
	const priceCents = numberField(fields, "priceCents");
	const ticketURL = stringField(fields, "ticketURL");

	if (!id.ok) return id;
	if (!film.ok) return film;
	if (!theatre.ok) return theatre;
	if (!screeningDate.ok) return screeningDate;
	if (!format.ok) return format;
	if (!time.ok) return time;
	if (!priceCents.ok) return priceCents;
	if (!ticketURL.ok) return ticketURL;

	return {
		ok: true,
		value: {
			id: id.value,
			film: film.value,
			theatre: theatre.value,
			screeningDate: screeningDate.value,
			format: format.value,
			time: time.value,
			priceCents: priceCents.value,
			ticketURL: ticketURL.value,
		},
	};
}

export function toList<T>(value: unknown, toItem: (item: unknown) => Result<T, string>): Result<T[], string> {
	if (Array.isArray(value) === false) {
		return { ok: false, error: "expected a list" };
	}
	const items: T[] = [];
	for (const element of value as unknown[]) {
		const item = toItem(element);
		if (!item.ok) return item;
		items.push(item.value);
	}
	return { ok: true, value: items };
}

export function toTrip(value: unknown): Result<TripData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "Expected a trip object." };
	}

	const id = numberField(fields, "screeningId");
	const status = stringField(fields, "status");

	if (!id.ok) return id;
	if (!status.ok) return status;

	if (!Number.isInteger(id.value) || id.value < 0) {
		return { ok: false, error: "Invalid screening ID." };
	}

	if (status.value !== "planned" && status.value !== "bought" && status.value !== "attended") {
		return { ok: false, error: "Invalid trip status." };
	}

	if (fields.notes !== undefined && typeof fields.notes !== "string") {
		return { ok: false, error: "Invalid trip notes." };
	}

	return {
		ok: true,
		value: {
			screeningId: id.value,
			status: status.value,
			notes: fields.notes,
		},
	};
}

function toCounts(value: unknown): Result<Record<string, number>, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "Expected a count object." };
	}

	const counts: Record<string, number> = {};

	for (const key of Object.keys(fields)) {
		const count = numberField(fields, key);

		if (!count.ok) return count;

		counts[key] = count.value;
	}

	return { ok: true, value: counts };
}

export function toMonthlySummary(value: unknown): Result<MonthlySummaryData, string> {
	const fields = fieldsOf(value);

	if (fields === undefined) {
		return { ok: false, error: "Expected a monthly summary." };
	}

	const year = numberField(fields, "year");
	const month = numberField(fields, "month");
	const totalTrips = numberField(fields, "totalTrips");
	const totalSpentCents = numberField(fields, "totalSpentCents");
	const theatres = toCounts(fields.theatres);
	const weekdays = toCounts(fields.weekdays);

	if (!year.ok) return year;
	if (!month.ok) return month;
	if (!totalTrips.ok) return totalTrips;
	if (!totalSpentCents.ok) return totalSpentCents;
	if (!theatres.ok) return theatres;
	if (!weekdays.ok) return weekdays;

	return {
		ok: true,
		value: {
			year: year.value,
			month: month.value,
			totalTrips: totalTrips.value,
			totalSpentCents: totalSpentCents.value,
			theatres: theatres.value,
			weekdays: weekdays.value,
		},
	};
}
