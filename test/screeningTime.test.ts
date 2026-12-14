import { expect, test } from "vitest";
import type { ScreeningData } from "../src/client/api";
import { conflictingScreening } from "../src/screeningTime";

const lateShow: ScreeningData = {
	id: 1,
	film: { id: 1, title: "Late show", year: 2000, director: "", synopsis: "", runtime: 120, ratings: [], genres: [] },
	theatre: { id: 1, name: "The Rio", address: "", websiteURL: "" },
	screeningDate: { year: 2026, month: 12, day: 31 },
	time: 1380,
	priceCents: 1500,
	format: "DCP",
	ticketURL: "",
};
const earlyShow: ScreeningData = { ...lateShow, id: 2, screeningDate: { year: 2027, month: 1, day: 1 }, time: 59 };

test("detects the last overlapping minute across New Year's midnight in either order", () => {
	expect(conflictingScreening(earlyShow, [lateShow])).toBe(lateShow);
	expect(conflictingScreening(lateShow, [earlyShow])).toBe(earlyShow);
});

test("allows back-to-back overnight screenings", () => {
	expect(conflictingScreening({ ...earlyShow, time: 60 }, [lateShow])).toBeUndefined();
});

test("skips an existing booking by ID but still reports different bookings at the same time", () => {
	const other = { ...lateShow, id: 3 };
	expect(conflictingScreening({ ...lateShow }, [lateShow])).toBeUndefined();
	expect(conflictingScreening(lateShow, [lateShow, other])).toBe(other);
});
