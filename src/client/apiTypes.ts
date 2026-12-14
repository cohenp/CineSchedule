export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type RatingData = {
	source: string;
	score: number;
	scale: number;
};

export type FilmData = {
	id: number;
	title: string;
	year: number;
	director: string;
	synopsis: string;
	runtime: number;
	ratings: RatingData[];
	genres: string[];
};

export type TheatreData = {
	id: number;
	name: string;
	address: string;
	websiteURL: string;
};

export type TheatrePreferences = { favourites: number[]; home?: number };
export type TheatreAction = "favourite" | "unfavourite" | "home" | "clearHome";

export type ScreeningDateData = {
	year: number;
	month: number;
	day: number;
};

export type ScreeningData = {
	id: number;
	film: FilmData;
	theatre: TheatreData;
	screeningDate: ScreeningDateData;
	format: string;
	time: number;
	priceCents: number;
	ticketURL: string;
};

export type TripStatus = "planned" | "bought" | "attended";

export type TripData = {
	screeningId: number;
	status: TripStatus;
	notes?: string;
};

export type GenerateScheduleRequest = {
	filmIDs: number[];
	screeningIDs: number[];
	startYear: number;
	startMonth: number;
	startDay: number;
	endYear: number;
	endMonth: number;
	endDay: number;
};

export type MonthlySummaryData = {
	year: number;
	month: number;
	totalTrips: number;
	totalSpentCents: number;
	theatres: Record<string, number>;
	weekdays: Record<string, number>;
};
