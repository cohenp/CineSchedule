import type { ScreeningData } from "../client/api";
import type { ScreeningFilters } from "../view/screeningFilters";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

function toMinutes(value: string): number | undefined {
	if (!value) return undefined;
	const [hours, minutes] = value.split(":").map(Number);
	return hours * 60 + minutes;
}

function readFilters(form: HTMLFormElement): ScreeningFilters {
	const data = new FormData(form);
	const field = (name: string): string => String(data.get(name) ?? "");
	const number = (name: string): number | undefined => (field(name) ? Number(field(name)) : undefined);
	const price = number("price");
	const theatre = number("theatre");
	return {
		startDate: field("startDate") || undefined,
		endDate: field("endDate") || undefined,
		dayOfWeek: number("dayOfWeek"),
		time: toMinutes(field("time")),
		earliestTime: toMinutes(field("earliestTime")),
		latestTime: toMinutes(field("latestTime")),
		theatreIds: theatre === undefined ? undefined : [theatre],
		formats: field("format") ? [field("format")] : undefined,
		maxPriceCents: price === undefined ? undefined : Math.round(price * 100),
		maxRuntime: number("runtime"),
	};
}

export class ScreeningFilterPanel {
	public constructor(
		private readonly panel: HTMLElement,
		private readonly onApply: (filters: ScreeningFilters) => void,
		private readonly screenings: ScreeningData[],
	) {}

	public show(): void {
		const form = this.panel.ownerDocument.createElement("form");
		form.className = "screening-filter-form";
		form.innerHTML = `
            <label class="filter-field">Start date<input type="date" name="startDate"></label>
            <label class="filter-field">End date<input type="date" name="endDate"></label>
            <label class="filter-field">Day of week<select name="dayOfWeek"><option value="">Any day</option></select></label>
            <label class="filter-field">Earliest time<input type="time" name="earliestTime"></label>
            <label class="filter-field">Latest time<input type="time" name="latestTime"></label>
            <label class="filter-field">Exact showtime<input type="time" name="time"></label>
            <label class="filter-field">Theatre<select name="theatre"><option value="">Any theatre</option></select></label>
            <label class="filter-field">Format<select name="format"><option value="">Any format</option></select></label>
            <label class="filter-field">Maximum price ($)<input type="number" name="price" min="0" step="0.01" placeholder="e.g. 20.00"></label>
            <label class="filter-field">Maximum runtime<input type="number" name="runtime" min="1" max="10000" placeholder="Minutes"></label>
            <div class="filter-actions">
                <button type="submit" class="primary-button">Apply Filters</button>
                <button type="button" class="secondary-button">Clear Filters</button>
            </div>`;
		this.populateOptions(form);
		form.addEventListener("submit", (event) => {
			event.preventDefault();
			this.onApply(readFilters(form));
		});
		form.querySelector(".secondary-button")?.addEventListener("click", () => {
			form.reset();
			this.onApply({});
		});
		this.panel.replaceChildren(form);
	}

	private populateOptions(form: HTMLFormElement): void {
		const select = (name: string): HTMLSelectElement => form.elements.namedItem(name) as HTMLSelectElement;
		WEEKDAYS.forEach((day, index) => select("dayOfWeek").add(new Option(day, String(index))));
		const theatres = new Map(this.screenings.map((s) => [s.theatre.id, s.theatre.name]));
		for (const [id, name] of [...theatres].sort((a, b) => a[1].localeCompare(b[1]))) {
			select("theatre").add(new Option(name, String(id)));
		}
		for (const format of [...new Set(this.screenings.map((s) => s.format))].sort()) {
			select("format").add(new Option(format, format));
		}
	}
}
