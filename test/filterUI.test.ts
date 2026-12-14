// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/dom";
import { expect, test, vi } from "vitest";
import { ScreeningFilterPanel } from "../src/ui/screeningFilterPanel";
import { buildScreeningQuery, type ScreeningFilters, validateFilters } from "../src/view/screeningFilters";

test("weekday and exact showtime stack with dates and free screenings, then reset", () => {
	const panel = document.createElement("div");
	const apply = vi.fn<(filters: ScreeningFilters) => void>();
	new ScreeningFilterPanel(panel, apply, []).show();
	document.body.append(panel);
	const page = within(panel);
	fireEvent.change(page.getByLabelText("Day of week"), { target: { value: "0" } });
	fireEvent.change(page.getByLabelText("Exact showtime"), { target: { value: "00:00" } });
	fireEvent.change(page.getByLabelText("Maximum price ($)"), { target: { value: "0" } });
	fireEvent.change(page.getByLabelText("Start date"), { target: { value: "2027-02-07" } });
	fireEvent.click(page.getByText("Apply Filters"));
	const filters = apply.mock.calls[0][0];
	expect(validateFilters(filters)).toBeUndefined();
	expect(Object.fromEntries(new URLSearchParams(buildScreeningQuery(filters)))).toEqual({
		dayOfWeek: "0",
		time: "0",
		maxPriceCents: "0",
		startYear: "2027",
		startMonth: "02",
		startDay: "07",
	});
	fireEvent.click(page.getByText("Clear Filters"));
	expect(apply).toHaveBeenLastCalledWith({});
	fireEvent.click(page.getByText("Apply Filters"));
	expect(buildScreeningQuery(apply.mock.calls[2][0])).toBe("");
	panel.remove();
});

test("exact time includes the endpoints of a range and rejects incompatible or malformed filters", () => {
	expect(validateFilters({ time: 840, earliestTime: 840, latestTime: 840, dayOfWeek: 2 })).toBeUndefined();
	expect(validateFilters({ time: 840, earliestTime: 841 })).toMatch(/Exact showtime/);
	expect(validateFilters({ time: 840, latestTime: 839 })).toMatch(/Exact showtime/);
	expect(validateFilters({ dayOfWeek: 7 })).toMatch(/day/);
	expect(validateFilters({ time: 1440 })).toMatch(/time/);
	expect(validateFilters({ startDate: "2027-02-29" })).toMatch(/date/);
});
