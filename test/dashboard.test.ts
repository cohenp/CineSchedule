// @vitest-environment jsdom

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { waitFor } from "@testing-library/dom";
import { expect, test, vi } from "vitest";
import type { ScreeningData } from "../src/client/api";
import { HttpCinemaApi } from "../src/client/cinemaApi";
import { dispatch, type HttpMethod } from "../src/server/framework/router";
import { routes } from "../src/server/routes";
import { startService } from "../src/server/service";
import { Dashboard, requireElement } from "../src/ui/dashboard";

const element = (selector: string): HTMLElement => requireElement(document, selector);
const click = (selector: string): void => element(selector).click();

test("discover, preserve draft, generate, save, buy and record attendance using the real routes", async () => {
	const dir = await mkdtemp(join(tmpdir(), "cine-dashboard-"));
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-12-14T12:00Z"));
	try {
		const listing = join(dir, "list.json");
		const log = join(dir, "log.json");
		const legacy = join(dir, "old.json");
		const screening = (id: number, day: number, time: number): ScreeningData => ({
			id,
			screeningDate: { year: 2026, month: 12, day },
			time,
			format: "Standard",
			priceCents: 1250,
			film: {
				id,
				title: "Feature " + id,
				year: 2025,
				runtime: 110,
				director: "Director",
				ratings: [],
				genres: [],
				synopsis: "A film",
			},
			theatre: {
				id: id === 2 ? 2 : 1,
				name: id === 2 ? "VIFF" : "Rio",
				address: "Broadway",
				websiteURL: "https://example.com",
			},
			ticketURL: "https://example.com/tickets",
		});
		await writeFile(
			listing,
			JSON.stringify({
				screenings: [screening(1, 15, 720), screening(2, 15, 900), screening(3, 13, 720), screening(4, 15, 760)],
			}),
		);
		const service = await startService(listing, legacy, log);
		const api = new HttpCinemaApi(async (url, init) => {
			if (url.endsWith("/poster")) return Response.json({});
			const response = await dispatch(
				routes,
				service,
				(init?.method ?? "GET") as HttpMethod,
				"/" + url,
				init?.body ? JSON.parse(String(init.body)) : undefined,
			);
			return Response.json(response.body, { status: response.status });
		});
		const html = await readFile("public/index.html", "utf8");
		document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;
		await new Dashboard(document, api).start();
		expect(element("#film-grid").textContent).not.toContain("Feature 3");
		requireElement<HTMLInputElement>(document, '#discover-filters [name="startDate"]').value = "2026-12-16";
		requireElement<HTMLInputElement>(document, '#discover-filters [name="endDate"]').value = "2026-12-15";
		click("#discover-filters .primary-button");
		element("#film-search").dispatchEvent(new Event("input"));
		expect(element("#discover-filter-message").textContent).toContain("before start date");
		expect(document.querySelector(".film-card")).toBeNull();
		click("#discover-filters .secondary-button");
		await waitFor(() => expect(document.querySelector(".film-card")).not.toBeNull());
		click("#favourites-only");
		expect(element("#find-theatres").hidden).toBe(false);
		click("#find-theatres");
		const picker = requireElement<HTMLSelectElement>(document, "#theatre-picker");
		picker.value = "2";
		picker.dispatchEvent(new Event("change"));
		click("#theatre-favourite");
		await waitFor(() => expect(element("#theatre-favourite").getAttribute("aria-pressed")).toBe("true"));
		click("#theatre-home");
		await waitFor(() => expect(element("#theatre-home").getAttribute("aria-pressed")).toBe("true"));
		click("#nav-discover");
		expect(document.querySelectorAll("#film-grid .film-card")).toHaveLength(1);
		expect(element("#film-grid .card-venue").textContent).toContain("VIFF");
		click("#favourites-only");
		expect(element(".film-card p").textContent).toBe("Feature 2");
		click("#home-theatre");
		click(".theatre-film");
		expect(element("#film-info .venue-link").textContent).toBe("VIFF");
		click("#back-to-discover");
		expect(element("#theatres-page").hidden).toBe(false);
		click("#nav-discover");
		click("#film-grid .film-card:nth-child(2)");
		click(".add-screening-button");
		await waitFor(() => expect(element("#schedule-page").hidden).toBe(false));
		click("#nav-discover");
		click("#film-grid .film-card:nth-child(3)");
		expect(element(".screening-error").textContent).toContain("Overlaps with Feature 1");
		expect(document.querySelector(".add-screening-button")).toBeNull();
		click("#nav-schedule");
		expect(element("#export-calendar").hidden).toBe(true);
		expect(element(".calendar-screening").textContent).toContain("Feature 1");
		click("#open-generate-schedule");
		click('#generate-films input[value="4"]');
		click("#generate-submit");
		await waitFor(() => expect(element("#generate-message").textContent).toContain("Could not generate"));
		click('#generate-films input[value="4"]');
		click('#generate-films input[value="2"]');
		click("#generate-submit");
		await waitFor(() => expect(element("#generate-preview").hidden).toBe(false));
		click("#generate-apply");
		expect(document.querySelectorAll(".calendar-screening-draft")).toHaveLength(2);
		expect(service.cinemaLog.getTrips()).toHaveLength(0);
		click("#save-schedule");
		await waitFor(() => expect(element("#schedule-message").textContent).toContain("saved successfully"));
		expect(element("#export-calendar").hidden).toBe(false);
		click(".calendar-screening");
		click(".calendar-view");
		expect(element("#selected-screening").hidden).toBe(true);
		click("#next-booking");
		click(".calendar-screening");
		click("#selected-buy");
		await waitFor(() => expect(element(".calendar-ticket").textContent).toContain("Bought"));
		vi.setSystemTime(new Date("2026-12-16T12:00Z"));
		click("#nav-history");
		await waitFor(() => expect(document.querySelectorAll(".history-pending-row")).toHaveLength(2));
		click(".history-pending-row button");
		await waitFor(() => expect(element(".history-card").textContent).toContain("Feature 2"));
		click(".history-notes button");
		requireElement<HTMLTextAreaElement>(document, "textarea").value = "A favourite";
		click(".history-note-actions button");
		await waitFor(() => expect(element(".history-note-text").textContent).toBe("A favourite"));
		const reopened = await startService(listing, legacy, log);
		expect(reopened.cinemaLog.getTheatrePreferences()).toEqual({ favourites: [2], home: 2 });
		click(".history-card .venue-link");
		expect(requireElement<HTMLSelectElement>(document, "#theatre-picker").value).toBe("2");
		expect(reopened.cinemaLog.getHistory()[0].getNotes()).toBe("A favourite");
		expect(reopened.cinemaLog.getTrip(1)?.getStatus()).toBe("bought");
	} finally {
		vi.useRealTimers();
		document.body.replaceChildren();
		await rm(dir, { recursive: true, force: true });
	}
});
