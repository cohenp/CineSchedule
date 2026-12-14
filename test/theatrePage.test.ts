// @vitest-environment jsdom
import { fireEvent, waitFor, within } from "@testing-library/dom";
import { expect, test, vi } from "vitest";
import type { ScreeningData, TripData } from "../src/client/api";
import { TheatrePage } from "../src/ui/theatrePage";

function screening(id: number, film: number, day: number, time: number, venue = 1): ScreeningData {
	return {
		id,
		time,
		film: {
			id: film,
			title: "Film " + film,
			director: "Director",
			year: 2020,
			synopsis: "Story",
			runtime: 110,
			ratings: [],
			genres: [],
		},
		theatre: {
			id: venue,
			name: "Venue " + venue,
			address: "Street " + venue,
			websiteURL: "https://example.com/" + venue,
		},
		screeningDate: { year: day < 0 ? 2000 : 2099, month: 1, day: Math.abs(day) },
		format: "35mm",
		priceCents: 1450,
		ticketURL: "https://example.com",
	};
}
const rows = [
	screening(1, 1, 3, 700),
	screening(2, 2, 1, 900),
	screening(3, 3, 1, 600),
	screening(4, 3, 2, 600),
	screening(5, 5, -3, 600),
	screening(6, 6, -2, 600),
	screening(7, 7, -4, 600),
	screening(8, 8, -5, 600, 2),
	screening(9, 9, 1, 500, 2),
];
const trips: TripData[] = [
	{ screeningId: 1, status: "planned" },
	{ screeningId: 2, status: "bought" },
	...[5, 6, 7, 8].map((screeningId) => ({ screeningId, status: "attended" as const })),
];

test("theatre shows upcoming films chronologically and separates saved trips and watchlist titles by venue", () => {
	const root = document.createElement("div");
	const open = vi.fn();
	const page = new TheatrePage(root, open, vi.fn());
	page.show(rows, trips, [3, 9], { favourites: [], home: 1 });
	const ui = within(root);
	const titles = (): string[] =>
		Array.from(root.querySelectorAll(".theatre-film"), (button) => button.textContent ?? "");
	expect(ui.getByRole("link", { name: /Theatre website/ }).getAttribute("href")).toBe("https://example.com/1");
	expect(ui.getByRole("link", { name: /Directions/ }).getAttribute("href")).toContain("Street%201");
	expect(titles()).toEqual(["Film 3", "Film 2", "Film 3", "Film 1"]);
	fireEvent.click(ui.getByRole("button", { name: "Interested 1" }));
	expect(titles()).toEqual(["Film 3"]);
	fireEvent.click(ui.getByRole("button", { name: "Film 3" }));
	expect(open).toHaveBeenCalledWith(rows[2].film);
	fireEvent.click(ui.getByRole("button", { name: "Planned 1" }));
	expect(titles()).toEqual(["Film 1"]);
	fireEvent.click(ui.getByRole("button", { name: "Bought 1" }));
	expect(titles()).toEqual(["Film 2"]);
	fireEvent.click(ui.getByRole("button", { name: "Attended 3" }));
	expect(titles()).toEqual(["Film 7", "Film 5", "Film 6"]);
	fireEvent.change(ui.getByRole("combobox"), { target: { value: "2" } });
	expect(page.selectedId).toBe(2);
	expect(titles()).toEqual(["Film 9"]);
});

test("home and favourite controls survive a refresh and report errors without changing saved state", async () => {
	const root = document.createElement("div");
	const change = vi
		.fn()
		.mockResolvedValueOnce("Already favourited")
		.mockImplementationOnce(() => {
			page.show(rows, trips, [], { favourites: [2], home: 2 });
			return Promise.resolve(undefined);
		});
	const page = new TheatrePage(root, vi.fn(), change);
	page.show(rows, trips, [], { favourites: [], home: 2 });
	const ui = within(root);
	const star = ui.getByRole("button", { name: /Favourite/ });
	fireEvent.click(star);
	await ui.findByText("Already favourited");
	expect(star.getAttribute("aria-pressed")).toBe("false");
	fireEvent.click(star);
	await ui.findByText("Added to your favourite theatres.");
	expect(change).toHaveBeenCalledWith(2, "favourite");
	fireEvent.click(ui.getByRole("button", { name: /Home theatre/ }));
	await waitFor(() => expect(change).toHaveBeenCalledWith(2, "clearHome"));
});

test("empty catalogue and past-only venues have useful empty states", () => {
	const root = document.createElement("div");
	const page = new TheatrePage(root, vi.fn(), vi.fn());
	page.show([], [], [], { favourites: [] });
	expect(root.textContent).toContain("No theatres");
	page.show([rows[4]], trips, [], { favourites: [] });
	expect(root.textContent).toContain("No upcoming screenings");
	expect(root.textContent).toContain("Attended 1");
});
