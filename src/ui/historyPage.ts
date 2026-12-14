import type { MonthlySummaryData, ScreeningData, TripData } from "../client/api";
import type { CinemaApi } from "../client/cinemaApi";
import { sortScreenings } from "../view/films";

type HistoryApi = Pick<CinemaApi, "history" | "monthlyAnalytics" | "updateNotes" | "deleteHistory">;

export class HistoryPage {
	private readonly document: Document;
	private request = 0;
	private readonly drafts = new Map<number, string>();
	private selectedMonth = "";
	private pendingOpen = false;

	public constructor(
		private readonly page: HTMLElement,
		private readonly api: HistoryApi,
		private readonly onTripUpdated: (trip: TripData) => void,
		private readonly onTripDeleted: (screeningId: number) => void,
		private readonly getPending: () => ScreeningData[] = () => [],
		private readonly attend?: (id: number, error: HTMLElement) => Promise<void>,
		private readonly openTheatre?: (id: number) => void,
	) {
		this.document = page.ownerDocument;
	}

	public async show(screenings: ScreeningData[]): Promise<void> {
		const request = ++this.request;
		const loading = this.createElement("p", "page-message", "Loading history…");
		loading.setAttribute("role", "status");
		this.page.replaceChildren(loading);

		const [history, analytics] = await Promise.all([this.api.history(), this.api.monthlyAnalytics()]);

		if (request !== this.request) return;
		this.page.replaceChildren();
		this.renderPending(screenings);

		if (!history.ok) {
			this.showError(history.error);
			return;
		}

		if (!history.value.length) {
			const message = "No cinema trips yet. Mark a screening as attended to add it to your history.";
			this.page.append(this.createElement("p", "empty-message", message));
			return;
		}

		// A failed analytics request should never hide the trips or their notes.
		if (!analytics.ok) this.showError("Monthly totals unavailable. " + analytics.error);
		this.renderMonths(screenings, history.value, analytics.ok ? analytics.value : []);
	}

	private renderMonths(screenings: ScreeningData[], history: TripData[], analytics: MonthlySummaryData[]): void {
		const trips = new Map(history.map((trip) => [trip.screeningId, trip]));
		const visits = sortScreenings(screenings.filter((s) => trips.has(s.id))).reverse();
		if (visits.length !== trips.size) {
			this.showError("Some screening details could not be found.");
		}
		const months = new Map<string, HTMLElement>();
		const filter = this.document.createElement("select");
		filter.setAttribute("aria-label", "Filter visits by month");
		filter.className = "history-month-filter";
		const all = this.document.createElement("option");
		all.value = "";
		all.textContent = "All months";
		filter.append(all);
		for (const screening of visits) {
			const { year, month } = screening.screeningDate;
			const key = `${year}-${month}`;
			let section = months.get(key);
			if (!section) {
				section = this.createElement("section", "history-month");
				months.set(key, section);
				const date = new Date(year, month - 1, 1);
				const monthName = date.toLocaleDateString("en-CA", { month: "long", year: "numeric" });
				const option = this.document.createElement("option");
				option.value = key;
				option.textContent = monthName;
				filter.append(option);
				section.append(this.createElement("h2", "history-month-title", monthName));
				const summary = analytics.find((s) => s.year === year && s.month === month);
				if (summary) section.append(this.renderSummary(summary));
			}
			section.append(this.renderTrip(trips.get(screening.id)!, screening, screenings));
		}
		this.attachFilter(months, filter);
	}

	private attachFilter(months: Map<string, HTMLElement>, filter: HTMLSelectElement): void {
		if (months.size > 1) this.page.append(filter);
		if (!months.has(this.selectedMonth) || months.size < 2) this.selectedMonth = "";
		filter.value = this.selectedMonth;
		const applyFilter = (): void => {
			this.selectedMonth = filter.value;
			for (const [key, section] of months) {
				section.hidden = filter.value !== "" && filter.value !== key;
			}
		};
		filter.addEventListener("change", applyFilter);
		applyFilter();
		this.page.append(...months.values());
	}

	private renderPending(screenings: ScreeningData[]): void {
		const pending = sortScreenings(this.getPending()).reverse();
		const attend = this.attend;
		if (!attend || pending.length === 0) return;

		const panel = this.document.createElement("details");
		panel.className = "history-pending";
		panel.open = this.pendingOpen;
		panel.append(this.createElement("summary", "", `Confirm past screenings (${pending.length})`));
		for (const screening of pending) {
			const row = this.createElement("div", "history-pending-row");
			const details = this.createElement("div", "");
			const error = this.createElement("p", "history-error");
			details.append(
				this.createElement("strong", "", screening.film.title),
				this.createElement("p", "history-details", `${this.formatDate(screening)} · ${screening.theatre.name}`),
				error,
			);
			const button = this.createButton("Mark attended", "secondary-button");
			button.setAttribute("aria-label", `Mark attended — ${screening.film.title}, ${this.formatDate(screening)}`);
			button.addEventListener("click", async () => {
				button.disabled = true;
				error.textContent = "";
				await attend(screening.id, error);
				if (error.textContent) {
					button.disabled = false;
					return;
				}
				this.pendingOpen = panel.open;
				this.selectedMonth = "";
				await this.show(screenings);
			});
			row.append(details, button);
			panel.append(row);
		}
		this.page.append(panel);
	}

	private renderSummary(summary: MonthlySummaryData): HTMLElement {
		const grid = this.createElement("div", "history-summary");

		grid.append(
			this.summaryItem("Cinema trips", String(summary.totalTrips)),
			this.summaryItem("Total spent", this.formatPrice(summary.totalSpentCents)),
			this.renderCounts("Theatres visited", summary.theatres),
			this.renderCounts("Most frequent days", summary.weekdays),
		);

		return grid;
	}

	private summaryItem(label: string, value: string): HTMLElement {
		const item = this.createElement("div", "history-stat");

		item.append(this.createElement("p", "history-label", label), this.createElement("p", "history-stat-value", value));

		return item;
	}

	private renderCounts(label: string, counts: Record<string, number>): HTMLElement {
		const item = this.createElement("div", "history-stat");

		item.append(this.createElement("p", "history-label", label));

		const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);

		for (const [name, count] of entries) {
			const row = this.createElement("div", "history-count-row");

			row.append(this.createElement("span", "", name), this.createElement("span", "", String(count)));

			item.append(row);
		}

		return item;
	}

	private renderTrip(trip: TripData, screening: ScreeningData, screenings: ScreeningData[]): HTMLElement {
		const card = this.createElement("article", "history-card");

		const heading = this.createElement("div", "history-card-heading");

		heading.append(
			this.createElement("h3", "", screening.film.title),
			this.createElement("span", "screening-status status-attended", "Attended"),
		);

		const details = this.createElement("p", "history-details", this.formatDate(screening));

		const metadata = this.createElement("p", "history-details");
		if (this.openTheatre) {
			const venue = this.createButton(screening.theatre.name, "venue-link");
			venue.addEventListener("click", () => this.openTheatre?.(screening.theatre.id));
			metadata.append(venue);
		} else metadata.append(screening.theatre.name);
		metadata.append(" · " + screening.format + " · " + this.formatPrice(screening.priceCents));

		const notesArea = this.createElement("div", "history-notes");

		const deleteButton = this.createButton("Delete", "history-delete-button");

		const error = this.createElement("p", "history-error");

		if (this.drafts.has(trip.screeningId)) {
			this.editNotes(notesArea, trip);
		} else {
			this.renderNotes(notesArea, trip);
		}

		card.append(heading, details, metadata, notesArea, deleteButton, error);
		deleteButton.addEventListener("click", () => {
			void this.removeVisit(screening, screenings, deleteButton, error);
		});
		return card;
	}

	private async removeVisit(
		screening: ScreeningData,
		screenings: ScreeningData[],
		deleteButton: HTMLButtonElement,
		error: HTMLElement,
	): Promise<void> {
		const visit = `${screening.film.title} on ${this.formatDate(screening)}`;
		const message = `Delete your visit to ${visit} and its notes? This cannot be undone.`;
		if (!this.document.defaultView?.confirm(message)) return;

		deleteButton.disabled = true;
		error.textContent = "";

		const result = await this.api.deleteHistory(screening.id);

		if (!result.ok) {
			error.textContent = result.error;
			deleteButton.disabled = false;
			return;
		}

		this.drafts.delete(result.value);
		this.onTripDeleted(result.value);

		await this.show(screenings);
	}

	private renderNotes(container: HTMLElement, trip: TripData): void {
		container.replaceChildren();

		const label = this.createElement("p", "history-label", "My notes");

		const style = trip.notes ? "history-note-text" : "history-no-notes";
		const notes = this.createElement("p", style, trip.notes || "No notes yet.");

		const editButton = this.createButton(trip.notes ? "Edit notes" : "Add notes", "secondary-button");

		editButton.addEventListener("click", () => {
			this.editNotes(container, trip);
		});

		container.append(label, notes, editButton);
	}

	private editNotes(container: HTMLElement, trip: TripData): void {
		container.replaceChildren();

		const textarea = this.document.createElement("textarea");
		textarea.className = "history-textarea";
		textarea.value = this.drafts.get(trip.screeningId) ?? trip.notes ?? "";
		textarea.maxLength = 280;
		textarea.placeholder = "Write something about your cinema trip...";
		textarea.setAttribute("aria-label", "Trip notes");

		const counter = this.createElement("p", "history-counter", `${textarea.value.length}/280`);

		textarea.addEventListener("input", () => {
			this.drafts.set(trip.screeningId, textarea.value);
			counter.textContent = `${textarea.value.length}/280`;
		});

		const actions = this.createElement("div", "history-note-actions");

		const saveButton = this.createButton("Save", "primary-button");
		const cancelButton = this.createButton("Cancel", "secondary-button");

		const error = this.createElement("p", "history-error");

		cancelButton.addEventListener("click", () => {
			this.drafts.delete(trip.screeningId);
			this.renderNotes(container, trip);
			container.querySelector("button")?.focus();
		});

		saveButton.addEventListener("click", () => {
			void this.saveNotes(container, trip, textarea, error);
		});
		actions.append(saveButton, cancelButton);
		container.append(textarea, counter, actions, error);
		textarea.focus();
	}

	private async saveNotes(
		container: HTMLElement,
		trip: TripData,
		textarea: HTMLTextAreaElement,
		error: HTMLElement,
	): Promise<void> {
		error.textContent = "";
		if (textarea.value.length > 280) {
			error.textContent = "Notes cannot exceed 280 characters.";
			return;
		}
		const controls = container.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>("button, textarea");
		for (const control of controls) control.disabled = true;
		const result = await this.api.updateNotes(trip.screeningId, textarea.value);
		if (!result.ok) {
			error.textContent = result.error;
			for (const control of controls) control.disabled = false;
			textarea.focus();
			return;
		}
		this.drafts.delete(trip.screeningId);
		this.onTripUpdated(result.value);
		this.renderNotes(container, result.value);
		container.querySelector("button")?.focus();
	}

	private formatDate(screening: ScreeningData): string {
		const date = screening.screeningDate;

		return new Date(date.year, date.month - 1, date.day, 0, screening.time).toLocaleString("en-CA", {
			weekday: "short",
			year: "numeric",
			month: "long",
			day: "numeric",
			hour: "numeric",
			minute: "2-digit",
		});
	}

	private formatPrice(cents: number): string {
		return `$${(cents / 100).toFixed(2)}`;
	}

	private showError(message: string): void {
		this.page.append(this.createElement("p", "history-error", message));
	}

	private createButton(label: string, className: string): HTMLButtonElement {
		const button = this.document.createElement("button");

		button.type = "button";
		button.className = className;
		button.textContent = label;

		return button;
	}

	private createElement(tag: string, className: string, text?: string): HTMLElement {
		const element = this.document.createElement(tag);

		element.className = className;
		if (className === "history-error") element.setAttribute("role", "alert");

		element.textContent = text ?? "";

		return element;
	}
}
