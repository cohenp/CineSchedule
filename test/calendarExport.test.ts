// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import type { ScreeningData } from "../src/client/api";
import { calendarText, downloadCalendar } from "../src/ui/calendarExport";

const film = {
	id: 3,
	title: "Paris, Texas",
	director: "Wim Wenders",
	year: 1984,
	runtime: 145,
	synopsis: "",
	genres: [],
	ratings: [],
};
const show: ScreeningData = {
	id: 13,
	film,
	format: "35mm",
	priceCents: 1550,
	time: 1380,
	screeningDate: { year: 2026, month: 12, day: 31 },
	theatre: { id: 7, name: "Venue; Hall A", address: "Broadway\\East\r\nVancouver", websiteURL: "https://example.com" },
	ticketURL: "https://example.com/tickets",
};

test("exports Vancouver dates across midnight and New Year with stable IDs", () => {
	const first = calendarText([show], new Date("2026-11-15T12:34:56Z"));
	expect(first).toContain("DTSTART;TZID=America/Vancouver:20261231T230000");
	expect(first).toContain("DTEND;TZID=America/Vancouver:20270101T012500");
	expect(first).toContain("DTSTAMP:20261115T123456Z");
	expect(first).toContain("SUMMARY:Paris\\, Texas");
	expect(first).toContain("LOCATION:Venue\\; Hall A\\, Broadway\\\\East\\nVancouver");
	expect(first.endsWith("END:VCALENDAR\r\n")).toBe(true);
	const second = calendarText([{ ...show, id: 14 }, show], new Date("2026-12-01T00:00:00Z"));
	expect(second.match(/^UID:.+/gm)).toEqual(["UID:screening-14@cineschedule.local", first.match(/^UID:.+/m)?.[0]]);
});

test("folds multibyte characters safely and prevents new lines introducing calendar fields", () => {
	const title = "🎬é".repeat(60);
	const text = calendarText([{ ...show, film: { ...film, title: title + "\nEND:VEVENT" } }]);
	expect(text.replace(/\r\n /g, "")).toContain("SUMMARY:" + title + "\\nEND:VEVENT");
	for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});

test("downloads only nonempty schedules and cleans up the temporary link", () => {
	const create = vi.fn(() => "blob:calendar");
	const revoke = vi.fn();
	vi.useFakeTimers();
	vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
	const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
		expect(document.querySelector("a[download='CineSchedule.ics']")).not.toBeNull();
	});
	try {
		downloadCalendar(document, []);
		expect(click).not.toHaveBeenCalled();
		downloadCalendar(document, [show]);
		expect(click).toHaveBeenCalledTimes(1);
		expect(document.querySelector("a[download='CineSchedule.ics']")).toBeNull();
		vi.runAllTimers();
		expect(revoke).toHaveBeenCalledWith("blob:calendar");
	} finally {
		click.mockRestore();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	}
});
