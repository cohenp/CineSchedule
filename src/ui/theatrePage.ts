import type {
	FilmData,
	ScreeningData,
	TheatreAction,
	TheatreData,
	TheatrePreferences,
	TripData,
	TripStatus,
} from "../client/api";
import { groupScreeningsByDate, isUpcomingScreening, sortScreenings } from "../view/films";

const categories = ["upcoming", "interested", "planned", "bought", "attended"] as const;
type Category = (typeof categories)[number];
const captions = {
	upcoming: "All showtimes in Vancouver time.",
	interested: "Next showing here for each film on your watchlist.",
	planned: "Saved screenings without a ticket purchase.",
	bought: "Screenings with purchased tickets.",
	attended: "Visits confirmed in your history, most recent first.",
};
const confirmations = {
	favourite: "Added to your favourite theatres.",
	unfavourite: "Removed from your favourite theatres.",
	home: "Home theatre saved. Discover will show films playing here first.",
	clearHome: "Home theatre cleared.",
};

function groupByStatus(
	rows: ScreeningData[],
	statuses: Map<number, TripStatus>,
	interested: number[],
): Record<Category, ScreeningData[]> {
	const now = new Date();
	const upcoming = rows.filter((s) => isUpcomingScreening(s, now));
	// Interest is recorded per film. Keep only its earliest upcoming screening here.
	const pending = new Set(interested);
	return {
		upcoming,
		interested: upcoming.filter((s) => pending.delete(s.film.id)),
		planned: rows.filter((s) => statuses.get(s.id) === "planned"),
		bought: rows.filter((s) => statuses.get(s.id) === "bought"),
		attended: rows.filter((s) => statuses.get(s.id) === "attended").reverse(),
	};
}

export class TheatrePage {
	private selected?: number;
	private category: Category = "upcoming";

	public constructor(
		private readonly root: HTMLElement,
		private readonly openFilm: (film: FilmData) => void,
		private readonly change: (id: number, action: TheatreAction) => Promise<string | undefined>,
	) {}

	public get selectedId(): number | undefined {
		return this.selected;
	}

	private element<K extends keyof HTMLElementTagNameMap>(
		tag: K,
		className: string,
		text = "",
	): HTMLElementTagNameMap[K] {
		const node = this.root.ownerDocument.createElement(tag);
		node.className = className;
		node.textContent = text;
		return node;
	}

	public show(
		screenings: ScreeningData[],
		trips: TripData[],
		interested: number[],
		preferences: TheatrePreferences,
		theatreId?: number,
	): void {
		const venues = new Map(screenings.map((s) => [s.theatre.id, s.theatre]));
		const sorted = [...venues.values()].sort((a, b) => a.name.localeCompare(b.name));
		const selected = venues.get(theatreId ?? this.selected ?? preferences.home ?? -1) ?? sorted[0];
		if (!selected) {
			this.selected = undefined;
			this.root.replaceChildren(
				this.element("h2", "", "Theatres"),
				this.element("p", "empty-message", "No theatres in the catalogue yet."),
			);
			return;
		}
		if (this.selected !== selected.id) this.category = "upcoming";
		this.selected = selected.id;
		const picker = this.picker(sorted, preferences);
		picker.addEventListener("change", () => {
			this.show(screenings, trips, interested, preferences, Number(picker.value));
			this.root.querySelector<HTMLSelectElement>("#theatre-picker")?.focus();
		});
		const heading = this.element("div", "theatre-heading");
		heading.append(this.element("h2", "", "Theatres"), picker);
		const message = this.element("p", "page-message");
		message.id = "theatre-message";
		message.setAttribute("role", "status");
		const rows = sortScreenings(screenings.filter((s) => s.theatre.id === selected.id));
		const statuses = new Map(trips.map((t) => [t.screeningId, t.status]));
		const listing = this.listing(groupByStatus(rows, statuses, interested), statuses);
		this.root.replaceChildren(heading, this.profile(selected, preferences, message), message, listing);
	}

	private picker(venues: TheatreData[], preferences: TheatrePreferences): HTMLSelectElement {
		const picker = this.element("select", "");
		picker.id = "theatre-picker";
		picker.setAttribute("aria-label", "Choose a theatre");
		for (const venue of venues) {
			const home = preferences.home === venue.id ? " · Home" : "";
			const star = preferences.favourites.includes(venue.id) ? "★ " : "";
			const option = this.element("option", "", star + venue.name + home);
			option.value = String(venue.id);
			option.selected = this.selected === venue.id;
			picker.append(option);
		}
		return picker;
	}

	private venueDetails(venue: TheatreData): HTMLElement {
		const info = this.element("div", "theatre-info");
		info.append(this.element("h3", "", venue.name), this.element("p", "", venue.address));
		if (/^https?:\/\//i.test(venue.websiteURL)) {
			const link = this.element("a", "", "Theatre website ↗");
			link.id = "theatre-website";
			link.href = venue.websiteURL;
			link.target = "_blank";
			link.rel = "noopener noreferrer";
			info.append(link);
		}
		if (venue.address.trim()) {
			const directions = this.element("a", "", "Directions ↗");
			directions.href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(venue.address);
			directions.target = "_blank";
			directions.rel = "noopener noreferrer";
			info.append(directions);
		}
		return info;
	}

	private profile(venue: TheatreData, preferences: TheatrePreferences, message: HTMLElement): HTMLElement {
		const profile = this.element("section", "theatre-profile");
		const actions = this.element("div", "theatre-actions");
		const favourite = preferences.favourites.includes(venue.id);
		const home = preferences.home === venue.id;
		actions.append(
			this.preference(
				venue.id,
				"theatre-favourite",
				favourite ? "★ Favourited" : "☆ Favourite",
				favourite ? "unfavourite" : "favourite",
				favourite,
				message,
			),
			this.preference(
				venue.id,
				"theatre-home",
				home ? "Home theatre ✓" : "Set as home",
				home ? "clearHome" : "home",
				home,
				message,
			),
		);
		profile.append(this.venueDetails(venue), actions);
		return profile;
	}

	private preference(
		venue: number,
		id: string,
		text: string,
		action: TheatreAction,
		active: boolean,
		message: HTMLElement,
	): HTMLButtonElement {
		const button = this.element("button", "secondary-button", text);
		button.type = "button";
		button.id = id;
		button.setAttribute("aria-pressed", String(active));
		if (active) button.title = action === "clearHome" ? "Clear home theatre" : "Remove from favourites";
		button.addEventListener("click", async () => {
			const controls = this.root.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
				".theatre-actions button, #theatre-picker",
			);
			for (const control of controls) control.disabled = true;
			message.textContent = "Saving…";
			try {
				const error = await this.change(venue, action);
				const current = this.root.querySelector("#theatre-message");
				if (current && this.selected === venue) current.textContent = error ?? confirmations[action];
			} catch {
				message.textContent = "Could not save your preference. Please try again.";
			} finally {
				for (const control of controls) control.disabled = false;
				this.root.querySelector<HTMLButtonElement>("#" + id)?.focus({ preventScroll: true });
			}
		});
		return button;
	}

	private listing(groups: Record<Category, ScreeningData[]>, statuses: Map<number, TripStatus>): HTMLElement {
		const section = this.element("section", "theatre-listing");
		const controls = this.element("div", "theatre-categories");
		controls.setAttribute("role", "group");
		controls.setAttribute("aria-label", "Screenings at this theatre");
		const results = this.element("div", "theatre-results");
		for (const category of categories) {
			const label = category[0].toUpperCase() + category.slice(1);
			const button = this.element("button", "theatre-category", label + " ");
			button.append(this.element("span", "", String(groups[category].length)));
			button.type = "button";
			button.dataset.category = label;
			button.setAttribute("aria-pressed", String(this.category === category));
			button.addEventListener("click", () => {
				this.category = category;
				for (const child of controls.children) child.setAttribute("aria-pressed", String(child === button));
				this.renderRows(results, groups[category], statuses);
			});
			controls.append(button);
		}
		this.renderRows(results, groups[this.category], statuses);
		section.append(controls, results);
		return section;
	}

	private renderRows(container: HTMLElement, rows: ScreeningData[], statuses: Map<number, TripStatus>): void {
		const caption = this.element("p", "theatre-caption", captions[this.category]);
		caption.setAttribute("role", "status");
		container.replaceChildren(caption);
		if (!rows.length) {
			caption.textContent =
				this.category === "interested"
					? "No watchlist films are coming up here."
					: "No " + this.category + " screenings here.";
			return;
		}
		for (const group of groupScreeningsByDate(rows).values()) {
			const { year, month, day } = group[0].screeningDate;
			const date = new Date(year, month - 1, day).toLocaleDateString("en-CA", {
				weekday: "short",
				month: "long",
				day: "numeric",
				year: "numeric",
			});
			const section = this.element("section", "theatre-day");
			section.append(this.element("h4", "", date));
			for (const screening of group) section.append(this.row(screening, statuses.get(screening.id)));
			container.append(section);
		}
	}

	private row(s: ScreeningData, status?: TripStatus): HTMLElement {
		const row = this.element("div", "theatre-row");
		const time = new Date(2000, 0, 1, 0, s.time).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
		const film = this.element("button", "theatre-film", s.film.title);
		film.type = "button";
		film.addEventListener("click", () => this.openFilm(s.film));
		const details = this.element("div", "theatre-film-details");
		details.append(film, this.element("span", "", s.format + " · " + s.film.runtime + " min"));
		row.append(this.element("strong", "theatre-time", time), details);
		if (status)
			row.append(
				this.element(
					"span",
					"screening-status status-" + status,
					status === "bought" ? "🎟 Bought" : status === "planned" ? "Planned" : "Attended",
				),
			);
		row.append(this.element("span", "theatre-price", "$" + (s.priceCents / 100).toFixed(2)));
		return row;
	}
}
