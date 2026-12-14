export class InterestedFilms {
	private filmIDs: Set<number>;

	public constructor(filmIDs: number[] = []) {
		this.filmIDs = new Set(filmIDs);
	}

	public getFilmIDs(): number[] {
		return [...this.filmIDs];
	}

	public isInterested(filmId: number): boolean {
		return this.filmIDs.has(filmId);
	}

	public addFilm(filmId: number): void {
		if (this.isInterested(filmId)) {
			throw new Error("Film is already marked as interested.");
		}

		this.filmIDs.add(filmId);
	}

	public removeFilm(filmId: number): void {
		if (!this.isInterested(filmId)) {
			throw new Error("Film is not marked as interested.");
		}

		this.filmIDs.delete(filmId);
	}
}
