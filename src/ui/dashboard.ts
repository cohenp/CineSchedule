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

export { requireElement } from "./planner";

const pages = {
	discover: "discover",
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
	private fromWatchlist = false;
	private posters = new Map<number, string>();
	private current?: FilmData;
	private matches: ScreeningData[] = [];
	private showtimes: ScreeningData[] = [];
	private filterErrors: Partial<Record<"discover" | "film", string>> = {};
	private requests = { discover: 0, film: 0 };

	public constructor(document: Document, api: CinemaApi) {
		const p = new Planner(document, api);
		this.plan = p;
		this.grid = new FilmGrid(p.el("film-grid"), (film) => this.showFilm(film));
		this.watchlist = new FilmGrid(p.el("watchlist-grid"), (film) => this.showFilm(film));
		this.details = new FilmDetails(
			p.el("film-info"),
			(film) => void this.toggleInterest(film),
			(id, error) => void this.schedule?.add(id, error),
			(id, error) => void this.buy(id, error),
		);
		this.history = new HistoryPage(
			p.el("history-content"),
			api,
			(trip) => p.updateTrip(trip),
			(id) => p.deleteTrip(id),
			() => p.screenings.filter((s) => isFinished(s) && p.saved.includes(s.id) && p.draft.includes(s.id)),
			(id, error) => p.record(id, error, "attend"),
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
		this.bindNavigation();
		if (nav) nav.inert = false;
		for (const scope of ["discover", "film"] as const) {
			new ScreeningFilterPanel(
				p.el(scope + "-filters"),
				(filters) => void this.filter(scope, filters),
				p.upcoming,
			).show();
		}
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
		p.click("back-to-discover", () => this.navigate(this.fromWatchlist ? "watchlist" : "discover"));
		p.el("film-search").addEventListener("input", () => this.renderDiscover());
	}

	private navigate(page: Page): void {
		const p = this.plan;
		if (this.page !== page) {
			if (this.page === "schedule") this.schedule?.close();
			p.document.documentElement.scrollTop = 0;
		}
		this.page = page;
		const active = page === "film" ? (this.fromWatchlist ? "watchlist" : "discover") : page;
		for (const [name, id] of Object.entries(pages)) {
			p.el(id).hidden = name !== page;
			if (name === "film") continue;
			const nav = p.el("nav-" + name);
			nav.classList.toggle("active", name === active);
			if (name === active) nav.setAttribute("aria-current", "page");
			else nav.removeAttribute("aria-current");
		}
		if (page === "history") void this.history.show(p.screenings);
		if (page === "watchlist") this.renderWatchlist();
		if (page === "discover") this.renderDiscover();
	}

	private renderWatchlist(): void {
		const p = this.plan;
		const films = getUniqueFilms(p.screenings).filter((f) => p.interested.includes(f.id));
		this.watchlist.show(films, this.posters);
		p.el("watchlist-empty").hidden = films.length > 0;
	}

	private renderDiscover(): void {
		const p = this.plan;
		const films = getUniqueFilms(this.matches.filter((s) => isUpcomingScreening(s)));
		const matching = searchFilms(films, p.el<HTMLInputElement>("film-search").value);
		this.grid.show(matching, this.posters);
		p.el("discover-filter-message").textContent =
			this.filterErrors.discover ??
			(matching.length ? matching.length + " matching films" : "No matching screenings found.");
	}

	public showFilm(film: FilmData): void {
		const p = this.plan;
		this.fromWatchlist = this.page === "watchlist";
		p.el("back-to-discover").textContent = this.fromWatchlist ? "← Back to Watchlist" : "← Back to Discover";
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
		this.details.show(
			film,
			this.showtimes,
			this.posters.get(film.id),
			p.interested.includes(film.id),
			p.draft,
			p.saved,
			p.trips,
		);
		p.el("film-filter-message").textContent =
			this.filterErrors.film ??
			(this.showtimes.length ? this.showtimes.length + " matching showtimes" : "No matching screenings found.");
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
