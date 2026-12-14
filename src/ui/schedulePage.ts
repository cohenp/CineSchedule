import { vancouverNow } from "../cinemaTime";
import type { ScreeningData } from "../client/api";
import { conflictingScreening } from "../screeningTime";
import { getUniqueFilms, isFinished, isUpcomingScreening } from "../view/films";
import { type ScreeningFilters, validateFilters } from "../view/screeningFilters";
import { downloadCalendar } from "./calendarExport";
import { GenerateSchedulePanel } from "./generateFilmSchedule";
import type { Planner } from "./planner";
import { ScheduleCalander } from "./ScheduleCalander";
import { ScreeningFilterPanel } from "./screeningFilterPanel";
import { WeekDrag } from "./weekDrag";

function monday(date: Date): Date {
	const start = new Date(date);
	start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
	start.setHours(0, 0, 0, 0);
	return start;
}

function description(s: ScreeningData): string {
	const { year, month, day } = s.screeningDate;
	const when = new Date(year, month - 1, day, 0, s.time).toLocaleString("en-CA", {
		year: "numeric",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	});
	return [when, s.theatre.name, s.format, s.film.runtime + " min", "$" + (s.priceCents / 100).toFixed(2)].join(" · ");
}

export class SchedulePage {
	private week = monday(vancouverNow());
	private readonly drag: WeekDrag;
	private readonly calendar: ScheduleCalander;
	private readonly generator: GenerateSchedulePanel;
	private selected?: ScreeningData;
	private addition?: ScreeningData;
	private filters: ScreeningFilters = {};
	private request = 0;

	public constructor(
		private readonly plan: Planner,
		private readonly open: () => void,
	) {
		this.drag = new WeekDrag(plan, () => this.show());
		this.calendar = new ScheduleCalander(plan.el("schedule-calendar"), (s) => this.select(s));
		this.generator = new GenerateSchedulePanel(
			plan.el("generate-schedule-panel"),
			plan.api,
			() => [...plan.draft],
			(ids) => {
				const first = ids.find((id) => !plan.draft.includes(id));
				plan.draft = [...ids];
				this.show(first);
				this.message("Added to draft. Choose Save Changes to keep these screenings.");
			},
		);
		plan.click("previous-week", () => this.move(-7));
		plan.click("next-week", () => this.move(7));
		plan.click("next-booking", () => this.show(this.next()?.id));
		plan.click("save-schedule", () => void this.save());
		plan.click("discard-schedule", () => {
			plan.draft = [...plan.saved];
			this.show();
		});
		plan.click("clear-schedule", () => {
			plan.draft = plan.bought;
			this.show();
			if (plan.draft.length) this.message("Screenings with purchased tickets were kept.");
		});
		plan.click("export-calendar", () => this.exportCalendar());
		this.bindSelection();
		this.bindPanels();
	}

	private exportCalendar(): void {
		const p = this.plan;
		const saved = p.upcoming.filter((s) => p.saved.includes(s.id));
		if (p.changed) return this.message("Save or discard your draft before exporting.");
		if (!saved.length) return this.message("No upcoming saved screenings to export.");
		downloadCalendar(p.document, saved);
		this.message(
			"Exported " +
				saved.length +
				" upcoming " +
				(saved.length === 1 ? "screening" : "screenings") +
				" to CineSchedule.ics.",
		);
	}

	private bindPanels(): void {
		const p = this.plan;
		const generate = p.el("generate-schedule-panel");
		const add = p.el("add-screening-panel");
		p.click("open-generate-schedule", () => {
			const opening = generate.hidden;
			this.close();
			if (opening) {
				generate.hidden = false;
				this.generator.show(getUniqueFilms(p.upcoming), p.upcoming);
			}
		});
		p.click("add-from-schedule", () => {
			const opening = add.hidden;
			this.close();
			if (opening) {
				add.hidden = false;
				void this.search(this.filters);
			}
		});
		new ScreeningFilterPanel(p.el("schedule-filters"), (filters) => void this.search(filters), p.upcoming).show();
		p.el("schedule-film-search").addEventListener("input", () => void this.search(this.filters));
		p.click("confirm-add-screening", () => {
			if (this.addition) void this.add(this.addition.id, p.el("schedule-filter-message"));
		});
	}

	private bindSelection(): void {
		const p = this.plan;
		const calendar = p.el("schedule-calendar");
		calendar.addEventListener("click", (event) => {
			if (this.selected && event.target instanceof Element && event.target.closest(".calendar-view")) this.close();
		});
		calendar.addEventListener("input", () => {
			if (this.selected) this.close();
		});
		p.click("close-selected-screening", () => this.close());
		p.click("remove-screening", () => {
			if (!this.selected || p.bought.includes(this.selected.id)) return;
			p.draft = p.draft.filter((id) => id !== this.selected?.id);
			this.show();
		});
		p.click("switch-showtime", () => this.alternatives());
		for (const action of ["buy", "attend"] as const) {
			const button = p.el<HTMLButtonElement>("selected-" + action);
			button.addEventListener("click", async () => {
				if (!this.selected) return;
				const current = this.selected;
				const error = p.el("selected-error");
				button.disabled = true;
				await p.record(current.id, error, action);
				button.disabled = false;
				if (!error.textContent && this.selected === current) {
					this.show();
					this.message(action === "buy" ? "Tickets marked as bought." : "Trip moved to History.");
				}
			});
		}
	}

	public close(): void {
		this.drag.cancel();
		this.request++;
		this.selected = undefined;
		this.addition = undefined;
		for (const id of ["generate-schedule-panel", "add-screening-panel", "selected-screening"])
			this.plan.el(id).hidden = true;
		this.message("");
	}

	private message(text: string): void {
		this.plan.el("schedule-message").textContent = text;
	}

	private move(days: number): void {
		this.week.setDate(this.week.getDate() + days);
		this.show();
	}

	private next(): ScreeningData | undefined {
		return this.plan.screenings.find((s) => this.plan.draft.includes(s.id) && isUpcomingScreening(s));
	}

	public show(id?: number): void {
		this.close();
		this.open();
		const p = this.plan;
		const draft = p.screenings.filter((s) => p.draft.includes(s.id));
		const date = draft.find((s) => s.id === id)?.screeningDate;
		const focus = date && new Date(date.year, date.month - 1, date.day);
		if (focus) {
			this.week = monday(focus);
			p.document.documentElement.scrollTop = 0;
		}
		const end = new Date(this.week);
		end.setDate(end.getDate() + 6);
		const format = (d: Date): string => d.toLocaleDateString("en-CA", { day: "numeric", month: "short" });
		p.el("current-week").textContent = format(this.week) + " – " + format(end) + ", " + end.getFullYear();
		const next = this.next();
		const jump = p.el("next-booking");
		jump.hidden = !next;
		p.el("export-calendar").hidden = !next || p.changed;
		if (next) {
			const d = next.screeningDate;
			jump.textContent = "Next booking · " + format(new Date(d.year, d.month - 1, d.day)) + " →";
			jump.title = next.film.title;
		}
		const status = p.el("schedule-status");
		status.textContent = p.changed ? "● Unsaved Changes" : "✓ Saved";
		status.classList.toggle("unsaved", p.changed);
		for (const key of ["save-schedule", "discard-schedule"]) p.el<HTMLButtonElement>(key).disabled = !p.changed;
		this.calendar.show(draft, p.saved, this.week, p.bought, focus, this.drag.alternatives(this.week));
	}

	private async save(): Promise<void> {
		const error = await this.plan.save();
		if (!error) this.show();
		this.message(error ?? "Schedule saved successfully!");
	}

	private select(s: ScreeningData): void {
		this.close();
		this.selected = s;
		const p = this.plan;
		const saved = p.saved.includes(s.id);
		const bought = p.bought.includes(s.id);
		const future = isUpcomingScreening(s);
		const panel = p.el("selected-screening");
		p.el("selected-screening-title").textContent = s.film.title;
		const status = bought ? " · 🎟 Tickets bought" : saved ? "" : " · Save changes to mark tickets bought.";
		p.el("selected-screening-info").textContent = description(s) + status;
		p.el("selected-error").textContent = "";
		p.el("showtime-options").hidden = true;
		p.el("selected-buy").hidden = !saved || !future || bought;
		p.el("selected-attend").hidden = !saved || !isFinished(s);
		p.el("remove-screening").hidden = bought;
		p.el("switch-showtime").hidden = bought || !future;
		panel.hidden = false;
		panel.scrollIntoView?.({ block: "nearest" });
	}

	private option(text: string): HTMLButtonElement {
		const button = this.plan.document.createElement("button");
		button.type = "button";
		button.className = "showtime-option";
		button.textContent = text;
		return button;
	}

	private flagConflict(button: HTMLButtonElement, s: ScreeningData, draft: ScreeningData[]): void {
		const conflict = conflictingScreening(s, draft);
		if (!conflict) return;
		button.disabled = true;
		button.textContent += " · Overlaps with " + conflict.film.title;
	}

	private alternatives(): void {
		const p = this.plan;
		const current = this.selected;
		if (!current) return;
		const options = p.el("showtime-options");
		options.hidden = false;
		options.replaceChildren();
		for (const s of p.upcoming.filter((item) => item.film.id === current.film.id && !p.draft.includes(item.id))) {
			const button = this.option(description(s));
			this.flagConflict(
				button,
				s,
				p.draftScreenings.filter((row) => row.id !== current.id),
			);
			button.addEventListener("click", async () => {
				const ids = p.draft.map((id) => (id === current.id ? s.id : id));
				if (await p.preview(ids, p.el("selected-error"))) this.show(s.id);
			});
			options.append(button);
		}
		if (!options.childElementCount) options.textContent = "No alternative screenings available.";
	}

	public async add(id: number, error: HTMLElement): Promise<void> {
		const p = this.plan;
		if (p.draft.includes(id)) {
			error.textContent = "Screening is already in your schedule draft.";
			return;
		}
		if (await p.preview([...p.draft, id], error)) this.show(id);
	}

	private async search(filters: ScreeningFilters): Promise<void> {
		const request = ++this.request;
		this.filters = filters;
		this.addition = undefined;
		const p = this.plan;
		p.el("schedule-selection").hidden = true;
		const message = p.el("schedule-filter-message");
		const options = p.el("schedule-screening-options");
		options.replaceChildren();
		const error = validateFilters(filters);
		message.textContent = error ?? "Finding screenings…";
		if (error) return;
		const result = await p.api.filteredScreenings(filters);
		if (request !== this.request) return;
		if (!result.ok) {
			message.textContent = result.error;
			return;
		}
		const query = p.el<HTMLInputElement>("schedule-film-search").value.trim().toLowerCase();
		const matches = result.value.filter(
			(s) => isUpcomingScreening(s) && !p.draft.includes(s.id) && s.film.title.toLowerCase().includes(query),
		);
		message.textContent = matches.length ? matches.length + " matching screenings" : "No matching screenings found.";
		const draft = p.draftScreenings;
		for (const s of p.homeFirst(matches)) {
			const button = this.option(s.film.title + " — " + description(s));
			this.flagConflict(button, s, draft);
			button.addEventListener("click", () => {
				this.addition = s;
				p.el("schedule-selected-label").textContent = button.textContent;
				p.el("schedule-selection").hidden = false;
				options.querySelector(".selected")?.classList.remove("selected");
				button.classList.add("selected");
				message.textContent = "Confirm your selection below.";
			});
			options.append(button);
		}
	}
}
