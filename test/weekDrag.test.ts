// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import type { CinemaApi } from "../src/client/cinemaApi";
import { Planner } from "../src/ui/planner";
import { ScheduleCalander } from "../src/ui/ScheduleCalander";
import { WeekDrag } from "../src/ui/weekDrag";

test("week drags preserve clicks, cancel cleanly and apply only validated draft moves", async () => {
	document.body.innerHTML = '<div id="schedule-calendar"></div><p id="schedule-message"></p>';
	const previewSchedule = vi
		.fn()
		.mockResolvedValueOnce({ ok: false, error: "Unavailable" })
		.mockResolvedValue({ ok: true, value: [] });
	const plan = new Planner(document, { previewSchedule } as unknown as CinemaApi);
	const monday = new Date(2099, 0, 5);
	plan.saved = [1];
	plan.draft = [1];
	plan.screenings = [1, 2, 3].map((id) => ({
		id,
		time: 780,
		screeningDate: { year: 2099, month: 1, day: id === 1 ? 5 : 6 },
		film: { id: 1, title: "Film", year: 2025, director: "", synopsis: "", runtime: 120, genres: [], ratings: [] },
		theatre: { id, name: "Cinema " + id, address: "", websiteURL: "" },
		format: "DCP",
		priceCents: 1200,
		ticketURL: "",
	}));
	const select = vi.fn();
	const calendar = new ScheduleCalander(plan.el("schedule-calendar"), select);
	const render = (): void =>
		calendar.show(plan.draftScreenings, plan.saved, monday, [], undefined, drag.alternatives(monday));
	const drag = new WeekDrag(plan, render);
	render();
	const source = document.querySelector<HTMLButtonElement>('[data-screening-id="1"]');
	if (!source) throw new Error("Missing source");
	Object.defineProperty(document, "elementFromPoint", {
		configurable: true,
		value: (x: number) => (x === 150 ? document.querySelector('[data-target-id="3"]') : null),
	});
	const pointer = (type: string, clientX: number): void => {
		source.dispatchEvent(
			new PointerEvent(type, { clientX, clientY: 160, pointerId: 1, isPrimary: true, bubbles: true }),
		);
	};
	const lift = (): void => {
		pointer("pointerdown", 20);
		pointer("pointermove", 150);
	};
	try {
		pointer("pointerdown", 20);
		pointer("pointerup", 20);
		source.click();
		expect(select).toHaveBeenCalledTimes(1);
		lift();
		expect(document.querySelectorAll(".week-target")).toHaveLength(2);
		expect(document.querySelector(".week-target-active")?.textContent).toContain("Cinema 3");
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(document.querySelector(".week-target, .week-ghost, .week-origin")).toBeNull();
		lift();
		pointer("pointerup", 200);
		source.dispatchEvent(new MouseEvent("click", { detail: 1, bubbles: true }));
		expect(select).toHaveBeenCalledTimes(1);
		expect(previewSchedule).not.toHaveBeenCalled();
		lift();
		pointer("pointerup", 150);
		await vi.waitFor(() => expect(plan.el("schedule-message").textContent).toBe("Unavailable"));
		expect(plan.draft).toEqual([1]);
		lift();
		pointer("pointerup", 150);
		await vi.waitFor(() => expect(plan.draft).toEqual([3]));
		expect(plan.saved).toEqual([1]);
		expect(document.activeElement?.getAttribute("data-screening-id")).toBe("3");
	} finally {
		drag.cancel();
		Reflect.deleteProperty(document, "elementFromPoint");
	}
});
