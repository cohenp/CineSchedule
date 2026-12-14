import { vancouverNow } from "../cinemaTime";
import { InterestedFilms } from "./interestedFilms";
import { Schedule } from "./schedule";
import { Screening } from "./screening";
import { ScreeningCollection } from "./screeningCollection";
import { Trip, TripStatus } from "./trip";
import { TripCollection } from "./tripCollection";

export type TheatrePreferences = { favourites: number[]; home?: number };
export type TheatreAction = "favourite" | "unfavourite" | "home" | "clearHome";

export type MonthlySummary = {
	year: number;
	month: number;
	totalTrips: number;
	totalSpentCents: number;
	theatres: Record<string, number>;
	weekdays: Record<string, number>;
};

export class CinemaLog {
	private schedule: Schedule;
	private trips: TripCollection;
	private collection: ScreeningCollection;
	private interestedFilms: InterestedFilms;
	private readonly favourites: Set<number>;
	private home?: number;

	public constructor(
		schedule: Schedule,
		trips: TripCollection,
		collection: ScreeningCollection,
		interestedFilms: InterestedFilms,
		preferences: TheatrePreferences = { favourites: [] },
	) {
		this.schedule = schedule;
		this.trips = trips;
		this.collection = collection;
		this.interestedFilms = interestedFilms;
		this.favourites = new Set(preferences.favourites);
		this.home = preferences.home;
	}

	public getTheatrePreferences(): TheatrePreferences {
		const favourites = [...this.favourites];
		return this.home === undefined ? { favourites } : { favourites, home: this.home };
	}

	public changeTheatrePreference(id: number, action: TheatreAction): void {
		if (!this.collection.getScreenings().some((s) => s.getTheatre().getId() === id)) {
			throw new Error("Theatre not found.");
		}
		switch (action) {
			case "favourite":
				if (this.favourites.has(id)) throw new Error("You have already favourited this theatre.");
				this.favourites.add(id);
				break;
			case "unfavourite":
				if (!this.favourites.delete(id)) throw new Error("This theatre is not in your favourites.");
				break;
			case "home":
				this.home = id;
				break;
			case "clearHome":
				if (this.home !== id) throw new Error("This is not your current home theatre.");
				this.home = undefined;
		}
	}

	public getSchedule(): Schedule {
		return this.schedule;
	}

	public getTrips(): Trip[] {
		return this.trips.getTrips();
	}

	public getTrip(screeningId: number): Trip | undefined {
		return this.trips.getTrip(screeningId);
	}

	private findScreening(screeningId: number): Screening {
		const screening = this.collection.getScreeningsById(screeningId);

		if (screening === undefined) {
			throw new Error("Screening not found.");
		}

		return screening;
	}

	public hasStarted(screening: Screening, now: Date, offset = 0): boolean {
		const date = screening.getScreeningDate();

		const start = new Date(date.getYear(), date.getMonth() - 1, date.getDay(), 0, screening.getTime() + offset);

		return vancouverNow(now) >= start;
	}

	private checkTime(screening: Screening, status: TripStatus, now: Date): void {
		const started = this.hasStarted(screening, now);

		if (started && status !== "attended") {
			throw new Error("Screening has already started.");
		}

		if (status === "attended" && !this.hasStarted(screening, now, screening.getFilm().getRuntime())) {
			throw new Error("This screening has not finished yet.");
		}
	}

	public getInterestedFilmIDs(): number[] {
		return this.interestedFilms.getFilmIDs();
	}

	public markFilmInterested(filmId: number, now = new Date()): void {
		const filmExists = this.collection.getScreenings().some((screening) => screening.getFilm().getId() === filmId);

		if (!filmExists) {
			throw new Error("Film not found.");
		}

		if (this.schedule.getScreenings().some((s) => s.getFilm().getId() === filmId)) {
			throw new Error("This film is already planned. Remove it from your schedule first.");
		}
		if (!this.collection.getScreenings().some((s) => s.getFilm().getId() === filmId && !this.hasStarted(s, now))) {
			throw new Error("All screenings for this film have passed.");
		}
		this.interestedFilms.addFilm(filmId);
	}

	public removeFilmInterest(filmId: number): void {
		this.interestedFilms.removeFilm(filmId);
	}

	public markBought(screeningId: number, now: Date = new Date()): void {
		const screening = this.findScreening(screeningId);

		this.checkTime(screening, "bought", now);

		if (this.schedule.getScreeningsById(screeningId) === undefined) {
			throw new Error("Screening must be in schedule.");
		}

		const trip = this.trips.getTrip(screeningId);

		if (trip === undefined || (trip.getStatus() !== "planned" && trip.getStatus() !== "bought")) {
			throw new Error("Screening must be planned before buying tickets.");
		}

		this.trips.setTripStatus(screeningId, "bought");

		if (this.interestedFilms.isInterested(screening.getFilm().getId())) {
			this.interestedFilms.removeFilm(screening.getFilm().getId());
		}
	}

	public markAttended(screeningId: number, now: Date = new Date(), notes?: string): void {
		const screening = this.findScreening(screeningId);

		this.checkTime(screening, "attended", now);

		if (notes !== undefined && notes.length > 280) {
			throw new Error("Notes cannot exceed 280 characters.");
		}

		const scheduled = this.schedule.getScreeningsById(screeningId);

		this.trips.setTripStatus(screeningId, "attended");

		if (notes !== undefined) {
			this.trips.getTrip(screeningId)!.setNotes(notes);
		}

		if (scheduled !== undefined) {
			this.schedule = this.schedule.removeScreening(scheduled);
		}
	}

	public getHistory(): Trip[] {
		return this.trips.getTripsByStatus("attended").sort((a, b) => {
			const screeningA = this.findScreening(a.getScreeningId());
			const screeningB = this.findScreening(b.getScreeningId());

			const dateA = screeningA.getScreeningDate();
			const dateB = screeningB.getScreeningDate();

			const timeA = new Date(dateA.getYear(), dateA.getMonth() - 1, dateA.getDay(), 0, screeningA.getTime()).getTime();

			const timeB = new Date(dateB.getYear(), dateB.getMonth() - 1, dateB.getDay(), 0, screeningB.getTime()).getTime();

			return timeB - timeA;
		});
	}

	public deleteAttended(screeningId: number): void {
		const trip = this.trips.getTrip(screeningId);

		if (trip === undefined || trip.getStatus() !== "attended") {
			throw new Error("Attended trip not found.");
		}

		this.trips.removeTrip(screeningId);
	}

	public getMonthlyAnalytics(): MonthlySummary[] {
		const summaries = new Map<string, MonthlySummary>();

		for (const trip of this.getHistory()) {
			const screening = this.findScreening(trip.getScreeningId());
			const date = screening.getScreeningDate();

			const year = date.getYear();
			const month = date.getMonth();
			const key = year + "-" + month;

			if (!summaries.has(key)) {
				summaries.set(key, {
					year,
					month,
					totalTrips: 0,
					totalSpentCents: 0,
					theatres: {},
					weekdays: {},
				});
			}

			const summary = summaries.get(key)!;

			summary.totalTrips += 1;
			summary.totalSpentCents += screening.getPriceCents();

			const theatre = screening.getTheatre().getName();

			if (!summary.theatres[theatre]) {
				summary.theatres[theatre] = 0;
			}
			summary.theatres[theatre] += 1;

			const screeningDate = new Date(year, month - 1, date.getDay());

			const weekday = screeningDate.toLocaleDateString("en-CA", { weekday: "long" });

			if (summary.weekdays[weekday] === undefined) {
				summary.weekdays[weekday] = 0;
			}

			summary.weekdays[weekday] += 1;
		}

		return [...summaries.values()].sort((a, b) => b.year - a.year || b.month - a.month);
	}

	public buildSchedule(screeningIDs: number[], now: Date = new Date()): Schedule {
		let proposed = new Schedule([]);
		const added = new Set<number>();

		for (const id of screeningIDs) {
			if (added.has(id)) {
				throw new Error("Duplicate screening ID.");
			}

			added.add(id);

			const screening = this.findScreening(id);
			const previouslyScheduled = this.schedule.getScreeningsById(id) !== undefined;
			if (!previouslyScheduled && this.hasStarted(screening, now)) {
				throw new Error("This screening has already started. Only attendance can be recorded.");
			}

			proposed = proposed.addScreening(screening);
		}

		for (const trip of this.trips.getTripsByStatus("bought")) {
			if (!added.has(trip.getScreeningId())) {
				throw new Error("Cannot remove a screening with purchased tickets.");
			}
		}
		return proposed;
	}

	public commitSchedule(proposed: Schedule): void {
		const oldIDs = new Set(this.schedule.getScreenings().map((s) => s.getId()));
		const newIDs = new Set(proposed.getScreenings().map((s) => s.getId()));

		for (const id of oldIDs) {
			if (!newIDs.has(id)) {
				const trip = this.trips.getTrip(id);

				if (trip?.getStatus() === "planned") {
					this.trips.removeTrip(id);
				}
			}
		}

		for (const id of newIDs) {
			if (!oldIDs.has(id)) {
				this.trips.setTripStatus(id, "planned");
			} else if (this.trips.getTrip(id) === undefined) {
				this.trips.setTripStatus(id, "planned");
			}
		}
		for (const screening of proposed.getScreenings()) {
			if (oldIDs.has(screening.getId())) continue;
			const filmId = screening.getFilm().getId();
			if (this.interestedFilms.isInterested(filmId)) this.interestedFilms.removeFilm(filmId);
		}
		this.schedule = proposed;
	}

	public createDraftCopy(): CinemaLog {
		const copiedTrips = this.trips
			.getTrips()
			.map((trip) => new Trip(trip.getScreeningId(), trip.getStatus(), trip.getNotes()));

		return new CinemaLog(
			this.schedule,
			new TripCollection(copiedTrips),
			this.collection,
			new InterestedFilms(this.interestedFilms.getFilmIDs()),
			this.getTheatrePreferences(),
		);
	}
}
