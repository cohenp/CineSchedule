import { Trip, TripStatus } from "./trip";

export class TripCollection {
	private trips: Trip[];

	public constructor(trips: Trip[] = []) {
		this.trips = [...trips];
	}

	public getTrips(): Trip[] {
		return [...this.trips];
	}

	public getTrip(screeningId: number): Trip | undefined {
		return this.trips.find((trip) => trip.getScreeningId() === screeningId);
	}

	public addTrip(trip: Trip): void {
		if (this.getTrip(trip.getScreeningId()) !== undefined) {
			throw new Error("A trip with this screening ID already exists.");
		}
		this.trips.push(trip);
	}

	public removeTrip(screeningId: number): void {
		if (this.getTrip(screeningId) === undefined) {
			throw new Error("No trip found with this screening ID.");
		}
		this.trips = this.trips.filter((trip) => trip.getScreeningId() !== screeningId);
	}

	public getTripsByStatus(status: TripStatus): Trip[] {
		return this.trips.filter((trip) => trip.getStatus() === status);
	}

	public setTripStatus(screeningId: number, status: TripStatus): void {
		const trip = this.getTrip(screeningId);
		if (trip === undefined) {
			this.addTrip(new Trip(screeningId, status));
		} else {
			trip.setStatus(status);
		}
	}
}
