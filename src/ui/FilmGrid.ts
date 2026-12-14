import type { FilmData } from "../client/api";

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

	public show(films: FilmData[], posters: Map<number, string>): void {
		this.grid.replaceChildren();
		const doc = this.grid.ownerDocument;
		for (const film of films) {
			const card = doc.createElement("button");
			card.type = "button";
			card.className = "film-card";
			card.addEventListener("click", () => this.onFilmClick(film));
			const title = doc.createElement("p");
			title.textContent = film.title;
			card.append(posterCover(doc, film, posters.get(film.id)), title);
			this.grid.append(card);
		}
	}
}
