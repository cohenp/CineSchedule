import type { ScreeningData, TheatreAction, TheatrePreferences, TripData } from "../client/api";
import type { CinemaApi } from "../client/cinemaApi";
import { isUpcomingScreening, sortScreenings } from "../view/films";

export function requireElement<T extends Element>(document: Document, selector: string): T {
	const found = document.querySelector<T>(selector);
	if (!found) throw new Error("Missing page element " + selector);
	return found;
}

/** Shared session for the dashboard, schedule and history. Draft arrays are replaced on every edit. */
export class Planner {
	public preferences: TheatrePreferences = { favourites: [] };
	public screenings: ScreeningData[] = [];
	public interested: number[] = [];
	public draft: number[] = [];
	public saved: number[] = [];
	public trips: TripData[] = [];

	public constructor(
		public readonly document: Document,
		public readonly api: CinemaApi,
	) {}

	public el<T extends HTMLElement = HTMLElement>(id: string): T {
		return requireElement<T>(this.document, "#" + id);
	}

	public click(id: string, action: () => void): void {
		this.el(id).addEventListener("click", action);
	}

	public async load(): Promise<string | undefined> {
		const [all, schedule, interested, trips, preferences] = await Promise.all([
			this.api.screenings(),
			this.api.schedule(),
			this.api.interestedFilms(),
			this.api.trips(),
			this.api.theatrePreferences(),
		]);
		if (!all.ok) return all.error;
		if (!schedule.ok) return schedule.error;
		if (!interested.ok) return interested.error;
		if (!trips.ok) return trips.error;
		if (!preferences.ok) return preferences.error;
		this.preferences = preferences.value;
		this.screenings = sortScreenings(all.value);
		this.saved = schedule.value.map((s) => s.id);
		this.draft = [...this.saved];
		this.interested = interested.value.map((f) => f.id);
		this.trips = trips.value;
	}

	public async changeTheatre(id: number, action: TheatreAction): Promise<string | undefined> {
		const result = await this.duringEdit(this.api.changeTheatre(id, action));
		if (!result.ok) return result.error;
		this.preferences = result.value;
	}

	public homeFirst(rows: ScreeningData[]): ScreeningData[] {
		const home = this.preferences.home;
		if (home === undefined) return rows;
		return [...rows.filter((s) => s.theatre.id === home), ...rows.filter((s) => s.theatre.id !== home)];
	}

	public get draftScreenings(): ScreeningData[] {
		return this.screenings.filter((s) => this.draft.includes(s.id));
	}

	public get bought(): number[] {
		return this.trips.filter((t) => t.status === "bought").map((t) => t.screeningId);
	}

	public get upcoming(): ScreeningData[] {
		return this.screenings.filter((s) => isUpcomingScreening(s));
	}

	public get changed(): boolean {
		return this.draft.length !== this.saved.length || this.draft.some((id) => !this.saved.includes(id));
	}

	// A second click must not edit the draft while a booking change is pending.
	public async duringEdit<T>(operation: Promise<T>): Promise<T> {
		const body = this.document.body;
		body.inert = true;
		try {
			return await operation;
		} finally {
			body.inert = false;
		}
	}

	public async preview(ids: number[], error: HTMLElement): Promise<boolean> {
		const previous = this.draft;
		const result = await this.duringEdit(this.api.previewSchedule(ids));
		if (previous !== this.draft) {
			error.textContent = "Your draft changed. Please try again.";
			return false;
		}
		if (!result.ok) {
			error.textContent = result.error;
			return false;
		}
		this.draft = ids;
		error.textContent = "";
		return true;
	}

	public async save(): Promise<string | undefined> {
		const submitted = this.draft;
		const result = await this.duringEdit(this.api.saveSchedule(submitted));
		if (!result.ok) return result.error;
		const planned = new Set(result.value.filter((s) => !this.saved.includes(s.id)).map((s) => s.film.id));
		this.saved = result.value.map((s) => s.id);
		if (submitted === this.draft) this.draft = [...this.saved];
		this.interested = this.interested.filter((id) => !planned.has(id));
		this.trips = this.trips.filter((t) => t.status !== "planned");
		for (const id of this.saved) {
			if (!this.trips.some((t) => t.screeningId === id)) this.trips.push({ screeningId: id, status: "planned" });
		}
	}

	public updateTrip(trip: TripData): void {
		this.deleteTrip(trip.screeningId);
		this.trips.push(trip);
	}

	public deleteTrip(id: number): void {
		this.trips = this.trips.filter((t) => t.screeningId !== id);
	}

	public async record(id: number, error: HTMLElement, action: "buy" | "attend"): Promise<void> {
		error.textContent = "";
		if (!this.saved.includes(id) || !this.draft.includes(id)) {
			error.textContent = "Save this screening to your schedule first.";
			return;
		}
		const result = await this.duringEdit(action === "buy" ? this.api.markBought(id) : this.api.markAttended(id));
		if (!result.ok) {
			error.textContent = result.error;
			return;
		}
		this.updateTrip(result.value);
		if (action === "buy") {
			const film = this.screenings.find((s) => s.id === id)?.film.id;
			this.interested = this.interested.filter((i) => i !== film);
		} else {
			this.saved = this.saved.filter((i) => i !== id);
			this.draft = this.draft.filter((i) => i !== id);
		}
	}
}
