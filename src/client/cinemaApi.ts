import type { Result } from "../result";
import type { ScreeningFilters } from "../view/screeningFilters";
import {
	addInterestedFilm,
	changeTheatre,
	deleteHistory,
	FetchLike,
	FilmData,
	GenerateScheduleRequest,
	generateSchedule,
	getFilteredScreenings,
	getHistory,
	getInterestedFilms,
	getMonthlyAnalytics,
	getPoster,
	getSchedule,
	getScreenings,
	getTheatrePreferences,
	getTrips,
	MonthlySummaryData,
	markAttended,
	markBought,
	previewSchedule,
	removeInterestedFilm,
	ScreeningData,
	saveSchedule,
	TheatreAction,
	TheatrePreferences,
	TripData,
	updateTripNotes,
} from "./api";

export interface CinemaApi {
	theatrePreferences(): Promise<Result<TheatrePreferences, string>>;
	changeTheatre(id: number, action: TheatreAction): Promise<Result<TheatrePreferences, string>>;
	screenings(): Promise<Result<ScreeningData[], string>>;
	poster(filmId: number): Promise<Result<string | undefined, string>>;
	interestedFilms(): Promise<Result<FilmData[], string>>;
	addInterested(filmId: number): Promise<Result<number[], string>>;
	removeInterested(filmId: number): Promise<Result<number[], string>>;
	schedule(): Promise<Result<ScreeningData[], string>>;
	previewSchedule(screeningIds: number[]): Promise<Result<ScreeningData[], string>>;
	saveSchedule(screeningIds: number[]): Promise<Result<ScreeningData[], string>>;
	filteredScreenings(filters: ScreeningFilters): Promise<Result<ScreeningData[], string>>;
	trips(): Promise<Result<TripData[], string>>;
	markBought(screeningId: number): Promise<Result<TripData, string>>;
	markAttended(screeningId: number): Promise<Result<TripData, string>>;
	generateSchedule(request: GenerateScheduleRequest): Promise<Result<ScreeningData[], string>>;
	history(): Promise<Result<TripData[], string>>;
	monthlyAnalytics(): Promise<Result<MonthlySummaryData[], string>>;
	updateNotes(screeningId: number, notes: string): Promise<Result<TripData, string>>;
	deleteHistory(screeningId: number): Promise<Result<number, string>>;
}

export class HttpCinemaApi implements CinemaApi {
	public constructor(private readonly fetchLike: FetchLike) {}

	public theatrePreferences(): Promise<Result<TheatrePreferences, string>> {
		return getTheatrePreferences(this.fetchLike);
	}

	public changeTheatre(id: number, action: TheatreAction): Promise<Result<TheatrePreferences, string>> {
		return changeTheatre(this.fetchLike, id, action);
	}

	public screenings(): Promise<Result<ScreeningData[], string>> {
		return getScreenings(this.fetchLike);
	}

	public poster(filmId: number): Promise<Result<string | undefined, string>> {
		return getPoster(this.fetchLike, filmId);
	}

	public interestedFilms(): Promise<Result<FilmData[], string>> {
		return getInterestedFilms(this.fetchLike);
	}

	public addInterested(filmId: number): Promise<Result<number[], string>> {
		return addInterestedFilm(this.fetchLike, filmId);
	}

	public removeInterested(filmId: number): Promise<Result<number[], string>> {
		return removeInterestedFilm(this.fetchLike, filmId);
	}

	public schedule(): Promise<Result<ScreeningData[], string>> {
		return getSchedule(this.fetchLike);
	}

	public previewSchedule(screeningIds: number[]): Promise<Result<ScreeningData[], string>> {
		return previewSchedule(this.fetchLike, screeningIds);
	}
	public saveSchedule(screeningIds: number[]): Promise<Result<ScreeningData[], string>> {
		return saveSchedule(this.fetchLike, screeningIds);
	}
	public filteredScreenings(filters: ScreeningFilters): Promise<Result<ScreeningData[], string>> {
		return getFilteredScreenings(this.fetchLike, filters);
	}
	public trips(): Promise<Result<TripData[], string>> {
		return getTrips(this.fetchLike);
	}

	public markBought(screeningId: number): Promise<Result<TripData, string>> {
		return markBought(this.fetchLike, screeningId);
	}

	public markAttended(screeningId: number): Promise<Result<TripData, string>> {
		return markAttended(this.fetchLike, screeningId);
	}

	public generateSchedule(request: GenerateScheduleRequest): Promise<Result<ScreeningData[], string>> {
		return generateSchedule(this.fetchLike, request);
	}

	public history(): Promise<Result<TripData[], string>> {
		return getHistory(this.fetchLike);
	}

	public monthlyAnalytics(): Promise<Result<MonthlySummaryData[], string>> {
		return getMonthlyAnalytics(this.fetchLike);
	}

	public updateNotes(screeningId: number, notes: string): Promise<Result<TripData, string>> {
		return updateTripNotes(this.fetchLike, screeningId, notes);
	}

	public deleteHistory(screeningId: number): Promise<Result<number, string>> {
		return deleteHistory(this.fetchLike, screeningId);
	}
}
