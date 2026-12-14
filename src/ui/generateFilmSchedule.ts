import { vancouverNow } from "../cinemaTime";
import type { FilmData, GenerateScheduleRequest, ScreeningData } from "../client/api";
import type { CinemaApi } from "../client/cinemaApi";
import { isUpcomingScreening } from "../view/films";

function dateKey(year: number, month: number, day: number): string {
	return [String(year).padStart(4, "0"), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

function today(): string {
	const now = vancouverNow();
	return dateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function screeningDay(screening: ScreeningData): string {
	const { year, month, day } = screening.screeningDate;
	return dateKey(year, month, day);
}

const panelMarkup = `
	<h3>Generate Schedule</h3>
	<p class="generate-description">
		Choose a date range and films. We’ll keep your draft and find one showing per film.
		Bookings in this range already count.
	</p>
	<div class="generate-dates">
		<label>Start date<input id="generate-start" type="date" required></label>
		<label>End date<input id="generate-end" type="date" required></label>
	</div>
	<h4>Select films <span id="generate-count" role="status"></span></h4>
	<input id="generate-search" type="search" placeholder="Find a film…" aria-label="Find a film">
	<div id="generate-films"></div>
	<button id="generate-submit" class="primary-button" type="button">Generate Schedule</button>
	<p id="generate-message" role="status"></p>
	<div id="generate-preview" hidden>
		<h4>Proposed additions</h4>
		<div id="generate-results"></div>
		<button id="generate-apply" class="primary-button" type="button">Apply to Draft</button>
		<p class="generate-description">To keep the changes, choose Save Changes after applying.</p>
	</div>
`;

export class GenerateSchedulePanel {
	private screenings?: ScreeningData[];
	private proposal: ScreeningData[] = [];
	private startingIDs: number[] = [];

	public constructor(
		private readonly panel: HTMLElement,
		private readonly api: CinemaApi,
		private readonly getDraftIDs: () => number[],
		private readonly onApply: (screeningIDs: number[]) => void,
	) {}

	public show(films: FilmData[], screenings?: ScreeningData[]): void {
		this.panel.innerHTML = panelMarkup;
		this.clearPreview();
		this.screenings = screenings?.filter((s) => isUpcomingScreening(s));
		const start = this.element<HTMLInputElement>("#generate-start");
		const end = this.element<HTMLInputElement>("#generate-end");
		start.value = start.min = end.min = today();
		end.value = this.screenings?.map(screeningDay).sort().at(-1) ?? start.value;

		this.renderFilms(films);
		this.updateOptions();
		this.element("#generate-search").addEventListener("input", () => this.updateOptions());
		for (const input of [start, end, this.element("#generate-films")]) {
			input.addEventListener("change", () => {
				this.clearPreview();
				this.updateOptions();
			});
		}
		this.element("#generate-submit").addEventListener("click", () => void this.generate());
		this.element("#generate-apply").addEventListener("click", () => this.applyProposal());
	}

	private element<T extends HTMLElement = HTMLElement>(selector: string): T {
		const element = this.panel.querySelector<T>(selector);
		if (!element) throw new Error("Missing element: " + selector);
		return element;
	}

	private renderFilms(films: FilmData[]): void {
		const list = this.element("#generate-films");
		const document = this.panel.ownerDocument;
		for (const film of [...films].sort((a, b) => a.title.localeCompare(b.title))) {
			const label = document.createElement("label");
			label.className = "generate-film-option";
			const checkbox = document.createElement("input");
			checkbox.type = "checkbox";
			checkbox.value = String(film.id);
			const title = document.createElement("span");
			title.textContent = film.title + " (" + film.year + ")";
			label.append(checkbox, title, document.createElement("small"));
			list.appendChild(label);
		}
		const empty = document.createElement("p");
		empty.id = "generate-empty";
		empty.className = "generate-description";
		list.appendChild(empty);
	}

	private updateOptions(): void {
		const query = this.element<HTMLInputElement>("#generate-search").value.trim().toLowerCase();
		const start = this.element<HTMLInputElement>("#generate-start").value;
		const end = this.element<HTMLInputElement>("#generate-end").value;
		const counts = new Map<number, number>();
		for (const s of this.screenings ?? []) {
			const day = screeningDay(s);
			if ((!start || day >= start) && (!end || day <= end)) {
				counts.set(s.film.id, (counts.get(s.film.id) ?? 0) + 1);
			}
		}
		let visible = 0;
		for (const label of this.panel.querySelectorAll<HTMLLabelElement>(".generate-film-option")) {
			const input = label.querySelector("input")!;
			const count = counts.get(Number(input.value)) ?? 0;
			const unavailable = this.screenings !== undefined && !count;
			label.hidden =
				(!input.checked && unavailable) || !label.querySelector("span")!.textContent.toLowerCase().includes(query);
			if (!label.hidden) visible++;
			label.classList.toggle("unavailable", unavailable);
			label.querySelector("small")!.textContent = !this.screenings
				? ""
				: unavailable
					? "Unavailable"
					: count + (count === 1 ? " show" : " shows");
		}
		this.element("#generate-count").textContent = this.selectedFilmIDs().length + " selected";
		const empty = this.element("#generate-empty");
		empty.hidden = visible > 0;
		empty.textContent = query ? "No matches. Try another title or date range." : "No upcoming films in this range.";
	}

	private clearPreview(): void {
		this.proposal = [];
		this.element("#generate-preview").hidden = true;
		this.element("#generate-message").textContent = "";
	}

	private selectedFilmIDs(): number[] {
		const checked = this.panel.querySelectorAll<HTMLInputElement>("#generate-films input:checked");
		return Array.from(checked, (input) => Number(input.value));
	}

	private draftHasChanged(): boolean {
		const currentIDs = this.getDraftIDs();
		return currentIDs.length !== this.startingIDs.length || currentIDs.some((id) => !this.startingIDs.includes(id));
	}

	private buildRequest(): GenerateScheduleRequest | string {
		const start = this.element<HTMLInputElement>("#generate-start");
		const end = this.element<HTMLInputElement>("#generate-end");
		const filmIDs = this.selectedFilmIDs();
		if (!start.value || !end.value) return "Enter valid start and end dates.";
		if (end.valueAsNumber < start.valueAsNumber) return "End date cannot be before start date.";
		if (start.value < today()) return "Start date cannot be in the past.";
		if (!filmIDs.length) return "Select at least one film.";
		const unavailable = this.panel.querySelector(".unavailable input:checked");
		if (unavailable) {
			const title = unavailable.parentElement?.querySelector("span")?.textContent;
			return title + " has no showtimes in this range. Change dates or deselect it.";
		}
		const [startYear, startMonth, startDay] = start.value.split("-").map(Number);
		const [endYear, endMonth, endDay] = end.value.split("-").map(Number);
		this.startingIDs = [...this.getDraftIDs()];
		return { filmIDs, screeningIDs: this.startingIDs, startYear, startMonth, startDay, endYear, endMonth, endDay };
	}

	private async generate(): Promise<void> {
		this.clearPreview();
		this.updateOptions();
		const message = this.element("#generate-message");
		const request = this.buildRequest();
		if (typeof request === "string") {
			message.textContent = request;
			return;
		}
		const controls = this.panel.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, #generate-submit");
		for (const control of controls) control.disabled = true;
		message.textContent = "Finding compatible showtimes…";
		try {
			const result = await this.api.generateSchedule(request);
			// Reopening the panel replaces its controls. Ignore older responses.
			if (!this.panel.contains(message)) return;
			if (!result.ok) {
				message.textContent = result.error;
				return;
			}
			this.showProposal(result.value, message);
		} catch {
			message.textContent = "Unable to generate a schedule. Try again.";
		} finally {
			for (const control of controls) control.disabled = false;
		}
	}

	private showProposal(screenings: ScreeningData[], message: HTMLElement): void {
		const additions = screenings.filter((s) => !this.startingIDs.includes(s.id));
		if (this.draftHasChanged()) {
			message.textContent = "Your draft changed. Generate again.";
		} else if (additions.length === 0) {
			message.textContent = "All selected films are already in your draft for these dates.";
		} else if (additions.some((s) => !isUpcomingScreening(s))) {
			message.textContent = "A showing has already started. Generate again.";
		} else {
			this.proposal = screenings;
			this.renderProposal(additions);
			const total = additions.reduce((sum, s) => sum + s.priceCents, 0);
			message.textContent =
				additions.length +
				(additions.length === 1 ? " new screening" : " new screenings") +
				" · $" +
				(total / 100).toFixed(2);
		}
	}

	private renderProposal(screenings: ScreeningData[]): void {
		const results = this.element("#generate-results");
		const document = this.panel.ownerDocument;
		results.replaceChildren();
		for (const screening of screenings) {
			const item = document.createElement("div");
			item.className = "generate-result";
			const title = document.createElement("strong");
			title.textContent = screening.film.title;
			const info = document.createElement("p");
			const hours = String(Math.floor(screening.time / 60)).padStart(2, "0");
			const minutes = String(screening.time % 60).padStart(2, "0");
			info.textContent = [
				screeningDay(screening),
				hours + ":" + minutes,
				screening.film.runtime + " min",
				screening.theatre.name,
				screening.format,
				"$" + (screening.priceCents / 100).toFixed(2),
			].join(" · ");
			item.append(title, info);
			results.appendChild(item);
		}
		this.element("#generate-preview").hidden = false;
	}

	private applyProposal(): void {
		if (!this.proposal.length) return;
		const message = this.element("#generate-message");
		const expired = this.proposal.some((s) => !this.startingIDs.includes(s.id) && !isUpcomingScreening(s));
		if (this.draftHasChanged() || expired) {
			this.clearPreview();
			message.textContent = expired
				? "A showing has already started. Generate again."
				: "Your draft changed. Generate again.";
			return;
		}
		const ids = this.proposal.map((s) => s.id);
		this.clearPreview();
		message.textContent = "Added to draft. Click Save Changes to save.";
		this.onApply(ids);
	}
}
