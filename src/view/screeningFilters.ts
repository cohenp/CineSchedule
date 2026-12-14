export interface ScreeningFilters {
	filmTitle?: string;
	startDate?: string;
	endDate?: string;
	dayOfWeek?: number;
	time?: number;
	earliestTime?: number;
	latestTime?: number;
	theatreIds?: number[];
	formats?: string[];
	maxPriceCents?: number;
	maxRuntime?: number;
}

function validDate(value: string): boolean {
	const date = new Date(value + "T00:00:00Z");
	return Number.isFinite(date.getTime()) && date.getUTCFullYear() > 0 && date.toISOString().slice(0, 10) === value;
}

export function validateFilters(filters: ScreeningFilters): string | undefined {
	const { startDate, endDate, dayOfWeek, time, earliestTime, latestTime, maxPriceCents, maxRuntime } = filters;
	if ((startDate && !validDate(startDate)) || (endDate && !validDate(endDate))) {
		return "Enter a valid screening date.";
	}
	if (startDate && endDate && endDate < startDate) {
		return "End date cannot be before start date.";
	}
	if (dayOfWeek !== undefined && (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6)) {
		return "Select a valid day of the week.";
	}
	for (const minutes of [time, earliestTime, latestTime]) {
		if (minutes !== undefined && (!Number.isInteger(minutes) || minutes < 0 || minutes >= 1440)) {
			return "Enter a valid time.";
		}
	}
	if (earliestTime !== undefined && latestTime !== undefined && earliestTime > latestTime) {
		return "Earliest time cannot be after latest time.";
	}
	if (time !== undefined && (time < (earliestTime ?? 0) || time > (latestTime ?? 1439))) {
		return "Exact showtime must fall within the selected time range.";
	}
	if (maxPriceCents !== undefined && (!Number.isSafeInteger(maxPriceCents) || maxPriceCents < 0)) {
		return "Enter a valid maximum price.";
	}
	if (maxRuntime !== undefined && (!Number.isInteger(maxRuntime) || maxRuntime < 1 || maxRuntime > 10000)) {
		return "Enter a maximum runtime between 1 and 10,000 minutes.";
	}
	return undefined;
}

export function buildScreeningQuery(filters: ScreeningFilters): string {
	const params = new URLSearchParams();
	if (filters.theatreIds?.length) params.set("theatreID", filters.theatreIds.join(","));
	if (filters.formats?.length) params.set("format", filters.formats.join(","));
	const numbers = ["dayOfWeek", "time", "earliestTime", "latestTime", "maxRuntime", "maxPriceCents"] as const;
	for (const name of numbers) {
		if (filters[name] !== undefined) params.set(name, String(filters[name]));
	}
	for (const prefix of ["start", "end"] as const) {
		const date = filters[`${prefix}Date`];
		if (!date) continue;
		const [year, month, day] = date.split("-");
		params.set(prefix + "Year", year);
		params.set(prefix + "Month", month);
		params.set(prefix + "Day", day);
	}
	return params.toString();
}
