// Showtimes are Vancouver civil dates and minutes, regardless of device timezone.
const clock = new Intl.DateTimeFormat("en-CA", {
	timeZone: "America/Vancouver",
	year: "numeric",
	month: "numeric",
	day: "numeric",
	hour: "numeric",
	minute: "numeric",
	hourCycle: "h23",
});

export function vancouverNow(now = new Date()): Date {
	const fields = Object.fromEntries(clock.formatToParts(now).map((p) => [p.type, Number(p.value)]));
	return new Date(fields.year, fields.month - 1, fields.day, fields.hour, fields.minute);
}
