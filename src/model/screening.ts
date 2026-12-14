import { Film } from "./film";
import { Theatre } from "./theatre";

// A type representing a film format. Union of "Standard", "IMAX", "70mm", "35mm", "DBOX", and "IMAX 70mm".
export type Format =
	| "Standard"
	| "IMAX"
	| "70mm"
	| "35mm"
	| "DBOX"
	| "IMAX 70mm"
	| "3D"
	| "Dolby Vision"
	| "4DX"
	| "DCP"
	| "ScreenX"
	| "Vista Vision";
export const FORMATS = [
	"Standard",
	"IMAX",
	"70mm",
	"35mm",
	"DBOX",
	"IMAX 70mm",
	"3D",
	"Dolby Vision",
	"4DX",
	"DCP",
	"ScreenX",
	"Vista Vision",
];

// A type representing the date of a screening. Includes a year, month, and day.
// 1 <= month <= 12
// 1 <= day <= 31
export class ScreeningDate {
	private year: number;
	private month: number;
	private day: number;

	/** Creates a new ScreeningDate object with the given year, month, and day.
	 *
	 * @param year: The year of the screening date
	 * @param month: The month of the screening date
	 * @param day: The day of the screening date
	 */
	public constructor(year: number, month: number, day: number) {
		if (month < 1 || month > 12) {
			throw new Error("Invalid screening date. Month must be between 1 and 12.");
		}
		if (day < 1 || day > 31) {
			throw new Error("Invalid screening date. Day must be between 1 and 31.");
		}
		const date = new Date(0);
		date.setUTCFullYear(year, month - 1, day);
		if (
			!Number.isInteger(year) ||
			year < 1 ||
			date.getUTCFullYear() !== year ||
			date.getUTCMonth() !== month - 1 ||
			date.getUTCDate() !== day
		) {
			throw new Error("Invalid screening date.");
		}
		this.year = year;
		this.month = month;
		this.day = day;
	}

	public getYear(): number {
		return this.year;
	}

	public getMonth(): number {
		return this.month;
	}

	public getDay(): number {
		return this.day;
	}

	public equals(other: ScreeningDate): boolean {
		return this.year === other.year && this.month === other.month && this.day === other.day;
	}

	public isBefore(other: ScreeningDate): boolean {
		if (this.year < other.year) {
			return true;
		}
		if (this.year > other.year) {
			return false;
		}
		if (this.month < other.month) {
			return true;
		}
		if (this.month > other.month) {
			return false;
		}
		return this.day < other.day;
	}

	public isOnOrBefore(other: ScreeningDate): boolean {
		return this.isBefore(other) || this.equals(other);
	}
}

// A type representing a screening. Includes an id, film, theatre, screening date, format, time(min since midnight), price in cents, and ticket URL.
// 0 <= time < 1440 (i.e., the number of minutes since midnight)
// priceCents >= 0
export class Screening {
	private id: number;
	private film: Film;
	private theatre: Theatre;
	private screeningDate: ScreeningDate;
	private format: Format;
	private time: number;
	private priceCents: number;
	private ticketURL: string;

	/** Creates a new Screening object with the given id, film, theatre, screening date, format, time, price in cents, and ticket URL.
	 *
	 * INVARIANTS:
	 * 0 <= time < 1440 (i.e., the number of minutes since midnight)
	 * priceCents >= 0
	 *
	 * @param id: The id of the screening
	 * @param film: The film being screened
	 * @param theatre: The theatre where the screening is taking place
	 * @param screeningDate: The date of the screening
	 * @param format: The format of the screening (e.g. "Standard", "IMAX", etc.)
	 * @param time: The time of the screening in minutes since midnight
	 * @param priceCents: The price of the screening in cents
	 * @param ticketURL: The URL where tickets for the screening can be purchased
	 */

	public constructor(
		id: number,
		film: Film,
		theatre: Theatre,
		screeningDate: ScreeningDate,
		format: Format,
		time: number,
		priceCents: number,
		ticketURL: string,
	) {
		if (!Number.isInteger(time) || time < 0 || time >= 1440) {
			throw new Error("Invalid screening time. Must be between 0 and 1439 minutes since midnight.");
		}
		if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
			throw new Error("Invalid screening price. Must be a non-negative number.");
		}

		this.id = id;
		this.film = film;
		this.theatre = theatre;
		this.screeningDate = screeningDate;
		this.format = format;
		this.time = time;
		this.priceCents = priceCents;
		this.ticketURL = ticketURL;
	}

	public getId(): number {
		return this.id;
	}

	public getFilm(): Film {
		return this.film;
	}

	public getTheatre(): Theatre {
		return this.theatre;
	}

	public getScreeningDate(): ScreeningDate {
		return this.screeningDate;
	}

	public getFormat(): Format {
		return this.format;
	}

	public getTime(): number {
		return this.time;
	}

	public getPriceCents(): number {
		return this.priceCents;
	}

	public getTicketURL(): string {
		return this.ticketURL;
	}
}

export type ScreeningCriteria = {
	filmID?: number[];
	theatreID?: number[];

	startDate?: ScreeningDate;
	endDate?: ScreeningDate;

	dayOfWeek?: number;

	format?: Format[];

	time?: number;
	earliestTime?: number;
	latestTime?: number;

	minRuntime?: number;
	maxRuntime?: number;

	maxPriceCents?: number;
};
