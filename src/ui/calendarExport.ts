import type { ScreeningData } from "../client/api";

function escapeText(value: string): string {
	return value.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
}

// Fold long lines at UTF-8 character boundaries. Continuations begin with one space.
function fold(line: string): string {
	const encoder = new TextEncoder();
	let output = "";
	let bytes = 0;
	for (const character of line) {
		const size = encoder.encode(character).length;
		if (bytes + size > 75) {
			output += "\r\n ";
			bytes = 1;
		}
		output += character;
		bytes += size;
	}
	return output;
}

function timestamp(date: Date): string {
	return date.toISOString().slice(0, 19).replace(/[-:]/g, "");
}

function eventLines(screening: ScreeningData, stamp: string): string[] {
	const { year, month, day } = screening.screeningDate;
	const { theatre, film, time, id, format, priceCents } = screening;
	// Use UTC fields for calendar arithmetic only. The catalogue stores Vancouver wall times.
	const date = new Date(0);
	date.setUTCFullYear(year, month - 1, day);
	date.setUTCMinutes(time);
	const start = timestamp(date);
	date.setUTCMinutes(date.getUTCMinutes() + film.runtime);
	return [
		"BEGIN:VEVENT",
		"UID:screening-" + id + "@cineschedule.local",
		"DTSTAMP:" + stamp,
		"DTSTART;TZID=America/Vancouver:" + start,
		"DTEND;TZID=America/Vancouver:" + timestamp(date),
		"SUMMARY:" + escapeText(film.title),
		"LOCATION:" + escapeText([theatre.name, theatre.address].filter(Boolean).join(", ")),
		"DESCRIPTION:" + escapeText(format + " · " + film.runtime + " min · CAD $" + (priceCents / 100).toFixed(2)),
		"END:VEVENT",
	];
}

export function calendarText(screenings: ScreeningData[], now = new Date()): string {
	const stamp = timestamp(now) + "Z";
	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//CineSchedule//Vancouver Screenings//EN",
		...screenings.flatMap((screening) => eventLines(screening, stamp)),
		"END:VCALENDAR",
	];
	return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadCalendar(document: Document, screenings: ScreeningData[]): void {
	if (!screenings.length) return;
	const file = new Blob([calendarText(screenings)], { type: "text/calendar;charset=utf-8" });
	const url = URL.createObjectURL(file);
	const link = document.createElement("a");
	link.href = url;
	link.download = "CineSchedule.ics";
	link.hidden = true;
	document.body.append(link);
	try {
		link.click();
	} finally {
		link.remove();
		// Let the browser start reading the file before releasing the temporary URL.
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
}
