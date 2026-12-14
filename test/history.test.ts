// @vitest-environment jsdom
import { fireEvent, waitFor, within } from "@testing-library/dom";
import { afterEach, expect, test, vi } from "vitest";
import type { ScreeningData, TripData } from "../src/client/api";
import { err, ok } from "../src/result";
import { HistoryPage } from "../src/ui/historyPage";

function screening(id: number, title: string, month: number): ScreeningData {
	return {
		id,
		film: { id, title, year: 2000, director: "Director", synopsis: "Film", runtime: 90, ratings: [], genres: [] },
		theatre: { id: 1, name: "Rio", address: "Vancouver", websiteURL: "" },
		screeningDate: { year: 2026, month, day: 5 },
		format: "35mm",
		time: 840,
		priceCents: 1525,
		ticketURL: "",
	};
}

const visits = [screening(1, "First", 1), screening(2, "Second", 2)];
const first: TripData = { screeningId: 1, status: "attended", notes: "With Sam" };
const second: TripData = { screeningId: 2, status: "attended" };

function setup(trips: TripData[]): {
	page: HTMLDivElement;
	api: Pick<
		import("../src/client/cinemaApi").CinemaApi,
		"history" | "monthlyAnalytics" | "updateNotes" | "deleteHistory"
	>;
	ui: ReturnType<typeof within>;
	updated: (trip: TripData) => void;
	deleted: (id: number) => void;
} {
	const page = document.createElement("div");
	document.body.append(page);
	const api = {
		history: vi.fn(() => Promise.resolve(ok(trips))),
		monthlyAnalytics: vi.fn(() =>
			Promise.resolve(
				ok([
					{
						year: 2026,
						month: 1,
						totalTrips: 1,
						totalSpentCents: 1525,
						theatres: { rio: 1 },
						weekdays: { monday: 1 },
					},
				]),
			),
		),
		updateNotes: vi.fn((screeningId: number, notes: string) => Promise.resolve(ok({ ...first, screeningId, notes }))),
		deleteHistory: vi.fn((id: number) => Promise.resolve(ok(id))),
	};
	const updated = vi.fn();
	const deleted = vi.fn();
	return { page, api, updated, deleted, ui: within(page) };
}

afterEach(() => {
	vi.restoreAllMocks();
	document.body.replaceChildren();
});

test("groups visits newest first, filters months and formats ticket prices", async () => {
	const { page, api, updated, deleted, ui } = setup([first, second]);
	await new HistoryPage(page, api, updated, deleted).show(visits);
	expect(ui.getAllByRole("heading", { level: 3 }).map((el: HTMLElement) => el.textContent)).toEqual([
		"Second",
		"First",
	]);
	fireEvent.change(ui.getByRole("combobox"), { target: { value: "2026-1" } });
	expect(ui.getAllByRole("heading", { level: 3 })).toHaveLength(1);
	expect(ui.getByText("With Sam")).toBeTruthy();
	expect(page.querySelector(".history-summary")?.textContent).toContain("$15.25");
	expect(ui.getByText("monday")).toBeTruthy();
});

test("keeps notes editable if monthly analytics fails and restores unsaved edits across refresh", async () => {
	const { page, api, updated, deleted, ui } = setup([first]);
	const history = new HistoryPage(
		page,
		{ ...api, monthlyAnalytics: () => Promise.resolve(err("Offline")) },
		updated,
		deleted,
	);
	await history.show(visits);
	expect(ui.getByText(/Monthly totals/).textContent).toContain("Offline");
	fireEvent.click(ui.getByText("Edit notes"));
	fireEvent.input(ui.getByRole("textbox"), { target: { value: "x".repeat(280) } });
	expect(ui.getByText("280/280")).toBeTruthy();
	await history.show(visits);
	expect((ui.getByRole("textbox") as HTMLTextAreaElement).value).toBe("x".repeat(280));
	fireEvent.click(ui.getByText("Save"));
	await waitFor(() => expect(updated).toHaveBeenCalledWith({ ...first, notes: "x".repeat(280) }));
});

test("requires confirmation before deleting and reloads the empty state", async () => {
	const { page, api, updated, deleted, ui } = setup([first]);
	const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
	await new HistoryPage(page, api, updated, deleted).show(visits);
	fireEvent.click(ui.getByText("Delete"));
	expect(api.deleteHistory).not.toHaveBeenCalled();
	vi.mocked(api.history).mockResolvedValueOnce(ok([]));
	fireEvent.click(ui.getByText("Delete"));
	await ui.findByText(/No cinema trips/);
	expect(confirm).toHaveBeenCalledTimes(2);
	expect(deleted).toHaveBeenCalledWith(1);
});

test("shows pending bookings separately, supports retry and refreshes after attendance", async () => {
	const { page, api, updated, deleted, ui } = setup([]);
	let pending = [visits[0]];
	const attend = vi.fn((_id: number, error: HTMLElement) => {
		error.textContent = "Try again";
		return Promise.resolve();
	});
	await new HistoryPage(page, api, updated, deleted, () => pending, attend).show(visits);
	fireEvent.click(ui.getByText(/Confirm past/));
	fireEvent.click(ui.getByText("Mark attended"));
	await waitFor(() => expect((ui.getByText("Mark attended") as HTMLButtonElement).disabled).toBe(false));
	expect(ui.getByText("Try again")).toBeTruthy();
	attend.mockImplementationOnce(() => {
		pending = [];
		vi.mocked(api.history).mockResolvedValueOnce(ok([first]));
		return Promise.resolve();
	});
	fireEvent.click(ui.getByText("Mark attended"));
	await ui.findByText("With Sam");
	expect(ui.queryByText("Mark attended")).toBeNull();
});
