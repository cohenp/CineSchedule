import type { FilmData, ScreeningData } from "../client/api";

export function posterCover(doc: Document, film: FilmData, url?: string, imageClass = ""): HTMLElement {
	const cover = doc.createElement("span");
	cover.className = "poster-cover";
	const image = doc.createElement("img");
	image.className = imageClass;
	image.alt = "";
	image.dataset.filmId = String(film.id);
	image.addEventListener("error", () => image.removeAttribute("src"));
	if (url) image.src = url;

	const fallback = doc.createElement("span");
	fallback.className = "poster-fallback";
	fallback.setAttribute("aria-hidden", "true");
	fallback.textContent = film.title + " · " + film.year;
	cover.append(image, fallback);
	return cover;
}

export class FilmGrid {
	public constructor(
		private readonly grid: HTMLElement,
		private readonly onFilmClick: (film: FilmData) => void,
	) {}

	public show(films: FilmData[], posters: Map<number, string>, rows: ScreeningData[] = [], home?: number): void {
		this.grid.replaceChildren();
		const doc = this.grid.ownerDocument;
		const first = new Map<number, ScreeningData>();
		for (const row of rows) if (!first.has(row.film.id)) first.set(row.film.id, row);
		for (const film of films) {
			const card = doc.createElement("button");
			card.type = "button";
			card.className = "film-card";
			card.addEventListener("click", () => this.onFilmClick(film));
			const title = doc.createElement("p");
			title.textContent = film.title;
			card.append(posterCover(doc, film, posters.get(film.id)), title);
			const next = first.get(film.id);
			const when = doc.createElement("span");
			when.className = "card-showtime";
			when.textContent = "No upcoming screenings";
			card.append(when);
			if (next) {
				const { year, month, day } = next.screeningDate;
				when.textContent = new Date(year, month - 1, day, 0, next.time).toLocaleString("en-CA", {
					month: "short",
					day: "numeric",
					hour: "numeric",
					minute: "2-digit",
				});
				const venue = doc.createElement("span");
				venue.className = "card-venue";
				const atHome = next.theatre.id === home;
				venue.classList.toggle("at-home", atHome);
				venue.textContent = (atHome ? "Home · " : "") + next.theatre.name;
				venue.title = next.theatre.name;
				card.append(venue);
			}
			this.grid.append(card);
		}
	}
}
