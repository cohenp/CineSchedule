import type { ScreeningData } from "../client/api";

export interface ScreeningStatus {
	interested: boolean;
	planned: boolean;
	bought: boolean;
	attended: boolean;
}

export interface ScreeningTracking {
	screeningID: number;
	bought: boolean;
	attended: boolean;
}

export function getScreeningStatus(
	screening: ScreeningData,
	interestedFilmIDs: number[],
	savedScreeningIDs: number[],
	draftScreeningIDs: number[],
	tracking: ScreeningTracking[],
): ScreeningStatus {
	const record = tracking.find((item) => item.screeningID === screening.id);

	const inSaved = savedScreeningIDs.includes(screening.id);

	return {
		interested: interestedFilmIDs.includes(screening.film.id),
		planned: inSaved,
		bought: record?.bought ?? false,
		attended: record?.attended ?? false,
	};
}
