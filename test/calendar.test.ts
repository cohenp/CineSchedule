// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/dom";
import { expect, test, vi } from "vitest";
import type { ScreeningData } from "../src/client/api";
import { ScheduleCalander } from "../src/ui/ScheduleCalander";

function screening(id: number, year: number, month: number, day: number): ScreeningData {
	return {
		id,
		film: {
			id,
			title: "Film " + id,
			year: 2020,
			director: "Director",
			synopsis: "",
			runtime: 120,
			ratings: [],
			genres: [],
		},
		theatre: { id: 1, name: "The Rio", address: "", websiteURL: "" },
		screeningDate: { year, month, day },
		time: 1380,
		priceCents: 1500,
		format: "DCP",
		ticketURL: "",
	};
}

const first = screening(1, 2026, 12, 31);
const second = screening(2, 2027, 1, 1);
const last = screening(3, 2027, 1, 4);
const monday = new Date(2026, 11, 28);
const films: ScreeningData[] = [last, second, first];

test("week spans the year boundary and shows tickets, draft labels and full overnight runtimes", () => {
	const calendar = document.createElement("div");
	const select = vi.fn();
	new ScheduleCalander(calendar, select).show(films, [1], monday, [1]);
	const page = within(calendar);
	expect(page.queryByText("Film 3")).toBeNull();
	const card = page.getByRole("button", { name: /120 min.*Film 1.*The Rio.*Bought/ });
	expect(card.title).toContain("+1");
	fireEvent.click(card);
	expect(select).toHaveBeenCalledWith(first);
	expect(page.getByRole("button", { name: /Film 2.*Unsaved/ })).toBeTruthy();
});

test("range filters are inclusive, replace stale results on errors and survive a save", () => {
	const calendar = document.createElement("div");
	const view = new ScheduleCalander(calendar, vi.fn());
	view.show(films, [], monday);
	const page = within(calendar);
	fireEvent.click(page.getByText("Range"));
	fireEvent.input(page.getByLabelText("From"), { target: { value: "2027-01-01" } });
	fireEvent.input(page.getByLabelText("To"), { target: { value: "2026-12-31" } });
	expect(page.getByRole("status").textContent).toContain("before start date");
	expect(page.queryByText("Film 1")).toBeNull();
	fireEvent.input(page.getByLabelText("To"), { target: { value: "2027-01-04" } });
	view.show(films, [1, 2, 3], monday);
	expect(page.getAllByText(/^Film /).map((item) => item.textContent)).toEqual(["Film 2", "Film 3"]);
});

test("month and day views, empty dates and jumping to a new booking", () => {
	const calendar = document.createElement("div");
	const view = new ScheduleCalander(calendar, vi.fn());
	view.show([], [], monday);
	const page = within(calendar);
	expect(page.getByRole("status").textContent).toContain("empty");
	view.show(films, [], monday);
	fireEvent.click(page.getByText("Month"));
	fireEvent.input(page.getByLabelText("Month"), { target: { value: "2027-01" } });
	expect(page.getAllByText(/^Film /)).toHaveLength(2);
	fireEvent.click(page.getByText("Day"));
	fireEvent.input(page.getByLabelText("Date"), { target: { value: "2027-01-02" } });
	expect(page.getByRole("status").textContent).toContain("No screenings");
	fireEvent.input(page.getByLabelText("Date"), { target: { value: "2027-01-01" } });
	expect(page.getAllByText(/^Film /)).toHaveLength(1);
	view.show(films, [], monday, [], new Date(2026, 11, 31));
	expect(page.getAllByText(/^Film /)).toHaveLength(2);
});

test("short films retain a seven-day timeline with bounds including replacement slots", () => {
	const calendar = document.createElement("div");
	const view = new ScheduleCalander(calendar, vi.fn());
	view.show([], [], monday);
	expect(calendar.querySelectorAll(".calendar-week .calendar-day-track[data-date]")).toHaveLength(7);
	const short = screening(4, 2026, 12, 30);
	short.film.runtime = 15;
	short.time = 900;
	const early = screening(5, 2026, 12, 31);
	early.time = 540;
	view.show([short], [], monday, [], undefined, [early, second]);
	const track = calendar.querySelector<HTMLElement>('[data-date="2026-12-30"]');
	expect(track?.style.getPropertyValue("--hour-height")).toBe("84px");
	expect(track?.style.getPropertyValue("--first-hour")).toBe("8");
	expect(track?.style.getPropertyValue("--track-height")).toBe(17 * 84 + "px");
	const card = track?.querySelector<HTMLElement>('[data-screening-id="4"]');
	expect(card?.style.getPropertyValue("--film-height")).toBe("21px");
	expect(card?.style.getPropertyValue("--film-top")).toBe("588px");
	expect(calendar.querySelectorAll(".calendar-screening")).toHaveLength(1);
});
