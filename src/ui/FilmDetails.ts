import type { FilmData, ScreeningData, TripData } from "../client/api";
import { conflictingScreening } from "../screeningTime";
import { groupScreeningsByDate, sortScreenings } from "../view/films";
import { posterCover } from "./FilmGrid";

type ScreeningAction = (id: number, error: HTMLElement) => void;
type Booking = { draft: boolean; saved: boolean; bought: boolean; conflict?: ScreeningData };

function clock(minutes: number): string {
	return (
		new Date(2000, 0, 1, 0, minutes).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }) +
		(minutes >= 1440 ? " (+1 day)" : "")
	);
}

export class FilmDetails {
	public constructor(
		private readonly details: HTMLElement,
		private readonly showtimes: HTMLElement,
		private readonly onInterestedClick: (film: FilmData) => void,
		private readonly onAddScreening: ScreeningAction,
		private readonly onBought: ScreeningAction,
		private readonly openTheatre: (id: number) => void,
	) {}

	public show(
		film: FilmData,
		screenings: ScreeningData[],
		posterURL?: string,
		isInterested = false,
		draftScreeningIDs: number[] = [],
		savedScreeningIDs: number[] = [],
		trips: TripData[] = [],
		draftRows: ScreeningData[] = [],
		home?: number,
	): void {
		const layout = this.element("div", "film-details-layout");
		layout.append(
			posterCover(this.details.ownerDocument, film, posterURL, "details-poster"),
			this.information(film, isInterested),
		);
		const section = this.details.ownerDocument.createDocumentFragment();
		const booking = (s: ScreeningData): Booking => ({
			draft: draftScreeningIDs.includes(s.id),
			saved: savedScreeningIDs.includes(s.id),
			bought: trips.some((t) => t.screeningId === s.id && t.status === "bought"),
			conflict: conflictingScreening(s, draftRows),
		});
		const preferred = screenings.filter((s) => s.theatre.id === home);
		const others = screenings.filter((s) => s.theatre.id !== home);
		if (preferred.length) this.list(section, "Home · " + preferred[0].theatre.name, preferred, booking);
		if (others.length) this.list(section, preferred.length ? "Other theatres" : "", others, booking);
		this.details.replaceChildren(layout);
		this.showtimes.replaceChildren(section);
	}

	private list(
		section: DocumentFragment,
		label: string,
		rows: ScreeningData[],
		booking: (s: ScreeningData) => Booking,
	): void {
		if (label) section.append(this.element("h2", "", label));
		for (const daily of groupScreeningsByDate(sortScreenings(rows)).values()) {
			const { year, month, day } = daily[0].screeningDate;
			const heading = new Date(year, month - 1, day).toLocaleDateString("en-CA", {
				month: "long",
				day: "numeric",
				weekday: "long",
				year: "numeric",
			});
			section.append(this.element("h3", "", heading));
			for (const row of daily) section.append(this.tile(row, booking(row)));
		}
	}

	private information(film: FilmData, interested: boolean): HTMLElement {
		const info = this.element("div", "film-information");
		const genres = this.element("div", "film-genres");
		for (const genre of film.genres) genres.append(this.element("span", "genre-badge", genre));
		const ratings = this.element("div", "film-rating");
		for (const rating of film.ratings) {
			ratings.append(this.element("p", "", `${rating.source}: ${rating.score}/${rating.scale}`));
		}
		const watchlist = this.element("button", "watchlist-button", interested ? "✓ In Watchlist" : "+ Add to Watchlist");
		watchlist.type = "button";
		watchlist.setAttribute("aria-pressed", String(interested));
		watchlist.addEventListener("click", () => this.onInterestedClick(film));
		info.append(
			this.element("h2", "", film.title),
			this.element("p", "", `${film.year} • ${film.runtime} min`),
			this.element("h3", "film-director", `Directed by ${film.director}`),
			genres,
			ratings,
			this.element("p", "film-synopsis", film.synopsis),
			watchlist,
		);
		return info;
	}

	private tile(screening: ScreeningData, booking: Booking): HTMLElement {
		const tile = this.element("div", "screening-tile");
		const time = this.element("h3", "showtime-clock", clock(screening.time));
		time.append(this.element("small", "", "Ends " + clock(screening.time + screening.film.runtime)));
		const venue = this.element("button", "venue-link", screening.theatre.name);
		venue.type = "button";
		venue.addEventListener("click", () => this.openTheatre(screening.theatre.id));
		tile.append(
			time,
			venue,
			this.element("span", "screening-format", screening.format),
			this.element("p", "", "$" + (screening.priceCents / 100).toFixed(2)),
			this.status(booking),
		);
		if (!screening.ticketURL.startsWith("https://example.com/")) {
			const ticket = this.element("a", "", "Tickets");
			ticket.href = screening.ticketURL;
			ticket.target = "_blank";
			ticket.rel = "noopener noreferrer";
			tile.append(ticket);
		}
		const error = this.element("p", "screening-error");
		error.setAttribute("role", "alert");
		if (booking.conflict) {
			error.textContent = "Overlaps with " + booking.conflict.film.title + " in your schedule.";
		} else if (!booking.bought && (!booking.draft || booking.saved)) {
			const button = booking.draft
				? this.element("button", "screening-action-button", "Mark Tickets Bought")
				: this.element("button", "add-screening-button", "+ Add to Schedule");
			button.type = "button";
			button.addEventListener("click", () => {
				error.textContent = "";
				if (booking.draft) this.onBought(screening.id, error);
				else this.onAddScreening(screening.id, error);
			});
			tile.append(button);
		}
		tile.append(error);
		return tile;
	}

	private status({ draft, saved, bought }: Booking): HTMLElement {
		const status = this.element("div", "screening-statuses");
		if (bought) {
			status.append(this.element("span", "screening-status status-bought", "🎟 Bought"));
		} else if (draft || saved) {
			const label = !draft ? "▣ Removal Unsaved" : saved ? "▣ Planned" : "▣ Planned · Unsaved";
			status.append(this.element("span", "screening-status status-planned", label));
		}
		return status;
	}

	private element<K extends keyof HTMLElementTagNameMap>(
		tag: K,
		className: string,
		text = "",
	): HTMLElementTagNameMap[K] {
		const node = this.details.ownerDocument.createElement(tag);
		node.className = className;
		node.textContent = text;
		return node;
	}
}
