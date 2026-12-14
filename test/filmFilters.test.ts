// @vitest-environment jsdom
import { readFile } from "node:fs/promises";
import { waitFor, within } from "@testing-library/dom";
import { afterEach, expect, test } from "vitest";
import type { ScreeningData } from "../src/client/api";
import { HttpCinemaApi } from "../src/client/cinemaApi";
import { Dashboard, requireElement } from "../src/ui/dashboard";

function screening(id: number, name: string): ScreeningData {
	return {
		id,
		time: 720,
		screeningDate: { year: 2099, month: 1, day: id },
		format: "Standard",
		priceCents: 1200,
		film: {
			id: 1,
			title: "First feature",
			year: 2025,
			runtime: 110,
			director: "Director",
			ratings: [],
			genres: [],
			synopsis: "Film",
		},
		theatre: { id, name, address: "Vancouver", websiteURL: "https://example.com" },
		ticketURL: "https://example.com/tickets",
	};
}

afterEach(() => document.body.replaceChildren());

test("film filters stay above grouped showtimes and retain their controls through rerenders", async () => {
	const html = await readFile("public/index.html", "utf8");
	document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;
	const rows = [screening(1, "Rio"), screening(2, "VIFF")];
	const api = new HttpCinemaApi((url) => {
		if (url === "screenings") return Promise.resolve(Response.json(rows));
		if (url.startsWith("screenings/filter")) return Promise.resolve(Response.json([rows[0]]));
		if (url === "theatre-preferences") return Promise.resolve(Response.json({ home: 2, favourites: [2] }));
		if (url.endsWith("/poster")) return Promise.resolve(Response.json({}));
		return Promise.resolve(Response.json([]));
	});
	const dashboard = new Dashboard(document, api);
	await dashboard.start();
	const click = (selector: string): void => requireElement<HTMLElement>(document, selector).click();
	click("#favourites-only");
	click("#film-grid .film-card");
	const section = requireElement<HTMLElement>(document, ".screenings-section");
	const ui = within(section);
	const heading = ui.getByRole("heading", { name: "Screenings" });
	const disclosure = requireElement<HTMLDetailsElement>(section.ownerDocument, "#film-info details");
	expect(heading.nextElementSibling).toBe(disclosure);
	expect(disclosure.nextElementSibling?.id).toBe("all-showtimes");
	expect(section.querySelector("#film-filter-message")?.nextElementSibling?.id).toBe("film-showtimes");
	click("#all-showtimes");
	expect(ui.getByText("Home · VIFF")).toBeTruthy();
	expect(ui.getByText("Other theatres")).toBeTruthy();
	disclosure.open = true;
	const theatre = requireElement<HTMLSelectElement>(document, '#film-filters [name="theatre"]');
	theatre.value = "1";
	click("#film-filters .primary-button");
	await waitFor(() => expect(ui.getByText("1 matching showtime")).toBeTruthy());
	expect(section.querySelector(".venue-link")?.textContent).toBe("Rio");
	expect(ui.getAllByRole("heading", { name: "Screenings" })).toHaveLength(1);
	expect(disclosure.open).toBe(true);
	expect(section.contains(theatre)).toBe(true);
	expect(theatre.value).toBe("1");
});
