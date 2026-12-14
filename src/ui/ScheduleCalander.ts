import { vancouverNow } from "../cinemaTime";
import type { ScreeningData } from "../client/api";
import { isUpcomingScreening, sortScreenings } from "../view/films";

const VIEWS = ["Day", "Week", "Month", "Range"] as const;
type View = (typeof VIEWS)[number];
const PIXELS_PER_HOUR = 84;

function dateKey(year: number, month: number, day: number): string {
	return [year.toString().padStart(4, "0"), month.toString().padStart(2, "0"), day.toString().padStart(2, "0")].join(
		"-",
	);
}

function localKey(date: Date): string {
	return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function screeningKey(screening: ScreeningData): string {
	const { year, month, day } = screening.screeningDate;
	return dateKey(year, month, day);
}

function weekDates(start: Date): string[] {
	return Array.from({ length: 7 }, (_, index) => {
		const day = new Date(start);
		day.setDate(start.getDate() + index);
		return localKey(day);
	});
}

function clock(minutes: number): string {
	const time = new Date(2000, 0, 1, 0, minutes).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
	return minutes >= 1440 ? time + " +1" : time;
}

export class ScheduleCalander {
	private view: View = "Week";
	private week: string[] = [];
	private filters = { date: "", month: "", from: "", to: "" };
	private screenings: ScreeningData[] = [];
	private alternatives: ScreeningData[] = [];
	private saved = new Set<number>();
	private bought = new Set<number>();

	public constructor(
		private readonly calendar: HTMLElement,
		private readonly onScreeningClick: (screening: ScreeningData) => void,
	) {}

	public show(
		screenings: ScreeningData[],
		savedIDs: number[],
		weekStart: Date,
		boughtIDs: number[] = [],
		focusDate?: Date,
		alternatives: ScreeningData[] = [],
	): void {
		const previousScroll = this.calendar.querySelector(".calendar-week-scroll")?.scrollLeft ?? 0;
		this.screenings = sortScreenings(screenings);
		this.saved = new Set(savedIDs);
		this.bought = new Set(boughtIDs);
		const week = weekDates(weekStart);
		this.alternatives = alternatives.filter((s) => week.includes(screeningKey(s)));
		if (focusDate || this.week[0] !== week[0]) {
			this.view = "Week";
			this.week = week;
			const today = localKey(vancouverNow());
			const date = focusDate ? localKey(focusDate) : week.includes(today) ? today : week[0];
			this.filters = { date, month: date.slice(0, 7), from: week[0], to: week[6] };
		}
		this.render();
		const scroll = this.calendar.querySelector<HTMLElement>(".calendar-week-scroll");
		if (!scroll) return;
		const track = focusDate && scroll.querySelector<HTMLElement>(`[data-date="${localKey(focusDate)}"]`);
		if (track) {
			scroll.scrollLeft = track.getBoundingClientRect().left - scroll.getBoundingClientRect().left - 80;
		} else {
			scroll.scrollLeft = previousScroll;
		}
	}

	private element<K extends keyof HTMLElementTagNameMap>(
		tag: K,
		className: string,
		text = "",
	): HTMLElementTagNameMap[K] {
		const node = this.calendar.ownerDocument.createElement(tag);
		node.className = className;
		node.textContent = text;
		return node;
	}

	private render(): void {
		this.calendar.dataset.view = this.view;
		const controls = this.element("div", "calendar-controls");
		const modes = this.element("div", "calendar-views");
		modes.setAttribute("role", "group");
		modes.setAttribute("aria-label", "Schedule view");
		for (const view of VIEWS) {
			const button = this.element("button", "calendar-view", view);
			button.type = "button";
			button.setAttribute("aria-pressed", String(this.view === view));
			button.addEventListener("click", () => {
				this.view = view;
				this.render();
				this.calendar.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
			});
			modes.append(button);
		}
		controls.append(modes);
		const results = this.element("div", "calendar-results");
		if (this.view === "Day") controls.append(this.dateInput("date", "Date", results));
		if (this.view === "Month") controls.append(this.dateInput("month", "Month", results));
		if (this.view === "Range")
			controls.append(this.dateInput("from", "From", results), this.dateInput("to", "To", results));
		this.calendar.replaceChildren(controls, results);
		this.renderResults(results);
	}

	private dateInput(field: keyof typeof this.filters, label: string, results: HTMLElement): HTMLLabelElement {
		const wrapper = this.element("label", "calendar-field", label);
		const input = this.element("input", "calendar-date");
		input.type = field === "month" ? "month" : "date";
		input.id = "calendar-" + field;
		input.value = this.filters[field];
		input.placeholder = field === "month" ? "YYYY-MM" : "YYYY-MM-DD";
		input.addEventListener("input", () => {
			this.filters[field] = input.value;
			this.renderResults(results);
		});
		wrapper.append(input);
		return wrapper;
	}

	private bounds(): [string, string] {
		const { date, month, from, to } = this.filters;
		switch (this.view) {
			case "Day":
				return [date, date];
			case "Month":
				return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? [month + "-01", month + "-31"] : ["", ""];
			case "Range":
				return [from, to];
			case "Week":
				return [this.week[0], this.week[6]];
		}
	}

	private renderResults(results: HTMLElement): void {
		const [start, end] = this.bounds();
		const message = this.element("p", "calendar-count");
		message.setAttribute("role", "status");
		results.replaceChildren(message);
		if (!start || !end || end < start) {
			message.classList.add("calendar-error");
			message.textContent =
				!start || !end ? "Enter a valid date for each field." : "End date cannot be before start date.";
			return;
		}
		const matches = this.screenings.filter((s) => screeningKey(s) >= start && screeningKey(s) <= end);
		if (!matches.length) {
			message.classList.add("calendar-empty");
			message.textContent = this.screenings.length
				? "No screenings in this period."
				: "Your schedule is empty. Add a screening or generate a schedule to get started.";
			if (this.view === "Week") results.append(this.grid(matches));
			return;
		}
		const total = matches.reduce((sum, s) => sum + s.film.runtime, 0);
		const count = matches.length === 1 ? "1 screening" : `${matches.length} screenings`;
		message.textContent = `${count} · ${Math.floor(total / 60)}h ${total % 60}m`;
		results.append(this.grid(matches));
	}

	private grid(matches: ScreeningData[]): HTMLElement {
		const timeline = this.view === "Week";
		const grid = this.element("div", timeline ? "calendar-week" : "calendar-agenda");
		const slots = timeline ? [...matches, ...this.alternatives] : matches;
		const earliest = slots.length ? Math.min(...slots.map((s) => s.time)) : 660;
		const latest = slots.length ? Math.max(...slots.map((s) => s.time + s.film.runtime)) : 1380;
		const firstHour = Math.max(0, Math.floor(earliest / 60) - 1);
		const lastHour = Math.ceil(latest / 60);
		if (timeline) grid.append(this.axis(firstHour, lastHour));
		const dates = timeline ? this.week : new Set(matches.map(screeningKey));
		for (const date of dates) {
			grid.append(
				this.day(
					date,
					matches.filter((s) => screeningKey(s) === date),
					firstHour,
					lastHour,
				),
			);
		}
		if (!timeline) return grid;
		const scroll = this.element("div", "calendar-week-scroll");
		scroll.tabIndex = 0;
		scroll.setAttribute("role", "region");
		scroll.setAttribute("aria-label", "Weekly showtimes");
		scroll.append(grid);
		return scroll;
	}

	private axis(first: number, last: number): HTMLElement {
		const axis = this.element("div", "calendar-time-axis");
		axis.setAttribute("aria-hidden", "true");
		const labels = this.element("div", "calendar-time-labels");
		for (let hour = first; hour < last; hour++) {
			const label = this.element("span", "calendar-time-label", clock(hour * 60));
			label.style.top = (hour - first) * PIXELS_PER_HOUR + "px";
			labels.append(label);
		}
		axis.append(this.element("div", "calendar-axis-heading"), labels);
		return axis;
	}

	private day(date: string, screenings: ScreeningData[], first: number, last: number): HTMLElement {
		const day = this.element("section", "calendar-day");
		const title = new Date(date + "T12:00:00").toLocaleDateString("en-CA", {
			weekday: "short",
			month: "short",
			day: "numeric",
			year: this.view === "Week" ? undefined : "numeric",
		});
		const heading = this.element("h3", "calendar-heading", title);
		if (date === localKey(vancouverNow())) heading.setAttribute("aria-current", "date");
		const track = this.element("div", "calendar-day-track");
		if (this.view === "Week") track.dataset.date = date;
		track.style.setProperty("--first-hour", String(first));
		track.style.setProperty("--track-height", (last - first) * PIXELS_PER_HOUR + "px");
		track.style.setProperty("--hour-height", PIXELS_PER_HOUR + "px");
		for (const screening of screenings) {
			const card = this.card(screening);
			card.style.setProperty("--film-top", (screening.time / 60 - first) * PIXELS_PER_HOUR + "px");
			card.style.setProperty("--film-height", (screening.film.runtime / 60) * PIXELS_PER_HOUR + "px");
			track.append(card);
		}
		day.append(heading, track);
		return day;
	}

	private card(screening: ScreeningData): HTMLButtonElement {
		const { id, time, film, theatre } = screening;
		const button = this.element("button", "calendar-screening");
		button.dataset.screeningId = String(id);
		if (this.view === "Week" && !this.bought.has(id) && isUpcomingScreening(screening)) button.dataset.movable = "true";
		if (film.runtime < 80) button.classList.add("calendar-short");
		if (film.runtime < 40) button.classList.add("calendar-mini");
		button.type = "button";
		button.addEventListener("click", () => this.onScreeningClick(screening));
		const duration = film.runtime + " min";
		const times = clock(time) + " – " + clock(time + film.runtime);
		button.title = [film.title, times, duration, theatre.name, screening.format].join(" · ");
		button.append(
			this.element("span", "calendar-block-time", clock(time) + " · " + duration),
			this.element("strong", "calendar-block-title", film.title),
			this.element("span", "calendar-block-theatre", theatre.name),
		);
		if (!this.saved.has(id)) {
			button.classList.add("calendar-screening-draft");
			button.append(this.element("span", "draft-label", "Unsaved"));
		} else if (this.bought.has(id)) {
			button.append(this.element("span", "calendar-ticket", "🎟 Bought"));
		}
		return button;
	}
}
