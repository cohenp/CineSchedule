import type { FilmData, ScreeningData } from "../client/api";
import type { CinemaApi } from "../client/cinemaApi";
import { getUniqueFilms, isFinished, isUpcomingScreening, searchFilms } from "../view/films";
import { type ScreeningFilters, validateFilters } from "../view/screeningFilters";
import { FilmDetails } from "./FilmDetails";
import { FilmGrid } from "./FilmGrid";
import { HistoryPage } from "./historyPage";
import { Planner } from "./planner";
import { SchedulePage } from "./schedulePage";
import { ScreeningFilterPanel } from "./screeningFilterPanel";
import { TheatrePage } from "./theatrePage";

export { requireElement } from "./planner";

const pages = {
	discover: "discover",
	theatres: "theatres-page",
	schedule: "schedule-page",
	watchlist: "watchlist-page",
	history: "history-page",
	film: "film-details",
};
type Page = keyof typeof pages;

export class Dashboard {
	private readonly plan: Planner;
	private readonly grid: FilmGrid;
	private readonly watchlist: FilmGrid;
	private readonly details: FilmDetails;
	private readonly history: HistoryPage;
	private schedule?: SchedulePage;
	private page: Page = "discover";
	private previous: "discover" | "watchlist" | "theatres" = "discover";
	private readonly theatres: TheatrePage;
	private favouritesOnly = false;
	private filmVenues?: number[];
	private posters = new Map<number, string>();
	private current?: FilmData;
	private matches: ScreeningData[] = [];
	private showtimes: ScreeningData[] = [];
	private filterErrors: Partial<Record<"discover" | "film", string>> = {};
	private requests = { discover: 0, film: 0 };

	public constructor(document: Document, api: CinemaApi) {
		const p = new Planner(document, api);
		this.plan = p;
		this.theatres = new TheatrePage(
			p.el("theatres-page"),
			(film) => this.showFilm(film),
			async (id, action) => {
				const error = await p.changeTheatre(id, action);
				if (!error) this.renderTheatres(id);
				return error;
			},
		);
		this.grid = new FilmGrid(p.el("film-grid"), (film) => this.showFilm(film));
		this.watchlist = new FilmGrid(p.el("watchlist-grid"), (film) => this.showFilm(film));
		this.details = new FilmDetails(
			p.el("film-overview"),
			p.el("film-showtimes"),
			(film) => void this.toggleInterest(film),
			(id, error) => void this.schedule?.add(id, error),
			(id, error) => void this.buy(id, error),
			(id) => this.openTheatre(id),
		);
		this.history = new HistoryPage(
			p.el("history-content"),
			api,
			(trip) => p.updateTrip(trip),
			(id) => p.deleteTrip(id),
			() => p.screenings.filter((s) => isFinished(s) && p.saved.includes(s.id) && p.draft.includes(s.id)),
			(id, error) => p.record(id, error, "attend"),
			(id) => this.openTheatre(id),
		);
	}

	public async start(): Promise<void> {
		const p = this.plan;
		const message = p.el("message");
		const nav = p.document.querySelector("nav");
		if (nav) nav.inert = true;
		message.textContent = "Loading screenings…";
		const error = await p.load();
		if (error) {
			message.textContent = error;
			return;
		}
		message.textContent = "";
		this.schedule = new SchedulePage(p, () => this.navigate("schedule"));

		if (nav) nav.inert = false;
		for (const scope of ["discover", "film"] as const) {
			new ScreeningFilterPanel(
				p.el(scope + "-filters"),
				(filters) => void this.filter(scope, filters),
				p.upcoming,
			).show();
		}
		this.bindNavigation();
		this.matches = p.upcoming;
		this.renderDiscover();
		const queue = getUniqueFilms(p.screenings);
		await Promise.all(Array.from({ length: 4 }, () => this.loadPoster(queue)));
	}

	private async loadPoster(queue: FilmData[]): Promise<void> {
		const film = queue.shift();
		if (!film) return;
		const poster = await this.plan.api.poster(film.id);
		if (poster.ok && poster.value) {
			this.posters.set(film.id, poster.value);
			const images = this.plan.document.querySelectorAll<HTMLImageElement>('img[data-film-id="' + film.id + '"]');
			for (const img of images) img.src = poster.value;
		}
		return this.loadPoster(queue);
	}

	private bindNavigation(): void {
		const p = this.plan;
		p.click("nav-schedule", () => this.schedule?.show());
		p.click("nav-watchlist", () => this.navigate("watchlist"));
		p.click("nav-history", () => this.navigate("history"));
		p.click("nav-discover", () => this.navigate("discover"));
		p.click("back-from-schedule", () => this.navigate("discover"));
		p.click("back-to-discover", () => this.navigate(this.previous));
		p.click("nav-theatres", () => this.navigate("theatres"));
		p.click("find-theatres", () => this.navigate("theatres"));
		p.click("home-theatre", () => this.openTheatre(p.preferences.home));
		p.click("favourites-only", () => {
			this.favouritesOnly = !this.favouritesOnly;
			this.renderDiscover();
		});
		p.click("all-showtimes", () => {
			this.filmVenues = undefined;
			this.renderDetails();
		});
		p.el("film-filters")
			.querySelector(".secondary-button")
			?.addEventListener("click", () => {
				this.filmVenues = undefined;
			});
		p.el("discover-filters")
			.querySelector(".secondary-button")
			?.addEventListener("click", () => {
				this.favouritesOnly = false;
			});
		p.el("film-search").addEventListener("input", () => this.renderDiscover());
	}

	private navigate(page: Page, theatreId?: number): void {
		const p = this.plan;
		if (this.page !== page) {
			if (this.page === "schedule") this.schedule?.close();
			p.document.documentElement.scrollTop = 0;
		}
		this.page = page;
		const active = page === "film" ? this.previous : page;
		for (const [name, id] of Object.entries(pages)) {
			p.el(id).hidden = name !== page;
			if (name === "film") continue;
			const nav = p.el("nav-" + name);
			nav.classList.toggle("active", name === active);
			if (name === active) nav.setAttribute("aria-current", "page");
			else nav.removeAttribute("aria-current");
		}
		if (page === "theatres") this.renderTheatres(theatreId);
		if (page === "history") void this.history.show(p.screenings);
		if (page === "watchlist") this.renderWatchlist();
		if (page === "discover") this.renderDiscover();
	}

	private openTheatre(id?: number): void {
		this.navigate("theatres", id);
	}

	private renderTheatres(id?: number): void {
		const p = this.plan;
		this.theatres.show(p.screenings, p.trips, p.interested, p.preferences, id);
	}

	private renderWatchlist(): void {
		const p = this.plan;
		const films = getUniqueFilms(p.screenings).filter((f) => p.interested.includes(f.id));
		this.watchlist.show(films, this.posters, p.homeFirst(p.upcoming), p.preferences.home);
		p.el("watchlist-empty").hidden = films.length > 0;
	}

	private renderDiscover(): void {
		const p = this.plan;
		const { favourites, home } = p.preferences;
		const toggle = p.el("favourites-only");
		toggle.setAttribute("aria-pressed", String(this.favouritesOnly));
		toggle.textContent = "★ Favourite theatres (" + favourites.length + ")";
		const link = p.el("home-theatre");
		const venue = p.screenings.find((s) => s.theatre.id === home)?.theatre;
		link.hidden = !venue;
		if (venue) link.textContent = "Home first · " + venue.name;
		const rows = p.homeFirst(
			this.matches.filter((s) => isUpcomingScreening(s) && (!this.favouritesOnly || favourites.includes(s.theatre.id))),
		);
		const matching = searchFilms(getUniqueFilms(rows), p.el<HTMLInputElement>("film-search").value);
		this.grid.show(matching, this.posters, rows, home);
		const empty = this.favouritesOnly && !favourites.length;
		p.el("find-theatres").hidden = !empty;
		const count = matching.length === 1 ? "1 matching film" : matching.length + " matching films";
		p.el("discover-filter-message").textContent =
			this.filterErrors.discover ??
			(empty
				? "Choose a favourite theatre to see its films here."
				: matching.length
					? count
					: "No matching screenings found.");
	}

	public showFilm(film: FilmData): void {
		const p = this.plan;
		this.previous = this.page === "watchlist" || this.page === "theatres" ? this.page : "discover";
		const labels = { discover: "Discover", watchlist: "Watchlist", theatres: "Theatres" };
		p.el("back-to-discover").textContent = "← Back to " + labels[this.previous];
		const id = this.theatres.selectedId;
		this.filmVenues =
			this.previous === "theatres" && id !== undefined
				? [id]
				: this.previous === "discover" && this.favouritesOnly
					? [...p.preferences.favourites]
					: undefined;
		p.el("film-message").textContent = "";
		p.el("film-filters").querySelector("form")?.reset();
		delete this.filterErrors.film;
		this.requests.film++;
		this.current = film;
		this.showtimes = p.upcoming.filter((s) => s.film.id === film.id);
		this.renderDetails();
		this.navigate("film");
	}

	private renderDetails(): void {
		const film = this.current;
		if (!film) return;
		const p = this.plan;
		const visible = this.showtimes.filter((s) => !this.filmVenues || this.filmVenues.includes(s.theatre.id));
		p.el("all-showtimes").hidden = !this.filmVenues;
		this.details.show(
			film,
			visible,
			this.posters.get(film.id),
			p.interested.includes(film.id),
			p.draft,
			p.saved,
			p.trips,
			p.draftScreenings,
			p.preferences.home,
		);
		p.el("film-filter-message").textContent =
			this.filterErrors.film ??
			(visible.length
				? visible.length + (visible.length === 1 ? " matching showtime" : " matching showtimes")
				: "No matching screenings found.");
	}

	private async filter(scope: "discover" | "film", filters: ScreeningFilters): Promise<void> {
		const request = ++this.requests[scope];
		const error = validateFilters(filters);
		const result = error ? { ok: false as const, error } : await this.plan.api.filteredScreenings(filters);
		if (request !== this.requests[scope]) return;
		this.filterErrors[scope] = result.ok ? undefined : result.error;
		const rows = result.ok ? result.value : [];
		if (scope === "discover") {
			this.matches = rows;
			this.renderDiscover();
		} else {
			this.showtimes = rows.filter((s) => s.film.id === this.current?.id && isUpcomingScreening(s));
			this.renderDetails();
		}
	}

	private async toggleInterest(film: FilmData): Promise<void> {
		const p = this.plan;
		const interested = p.interested.includes(film.id);
		const message = p.el("film-message");
		if (!interested && p.screenings.some((s) => s.film.id === film.id && p.draft.includes(s.id))) {
			message.textContent = "This film is already planned. Remove it from your schedule first.";
			return;
		}
		const result = await p.duringEdit(interested ? p.api.removeInterested(film.id) : p.api.addInterested(film.id));
		if (result.ok) p.interested = result.value;
		if (this.page === "watchlist") this.renderWatchlist();
		if (this.current?.id !== film.id) return;
		message.textContent = result.ok ? "" : result.error;
		if (result.ok) this.renderDetails();
	}

	private async buy(id: number, error: HTMLElement): Promise<void> {
		await this.plan.record(id, error, "buy");
		if (!error.textContent) this.renderDetails();
	}
}
