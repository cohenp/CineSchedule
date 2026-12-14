export type TripStatus = "planned" | "bought" | "attended";

export class Trip {
	private screeningId: number;
	private status: TripStatus;
	private notes: string | undefined;

	public constructor(screeningId: number, status: TripStatus, notes?: string) {
		if (notes && notes.length > 280) {
			throw new Error("Notes cannot exceed 280 characters.");
		}
		if (notes !== undefined && status !== "attended") {
			throw new Error("Notes can only be added for attended trips.");
		}
		if (!Number.isInteger(screeningId) || screeningId < 0) {
			throw new Error("Invalid screening ID.");
		}

		this.screeningId = screeningId;
		this.status = status;
		this.notes = notes;
	}

	public setStatus(status: TripStatus): void {
		if (this.status === "attended" && status !== "attended") {
			throw new Error("Cannot change the status of an attended trip.");
		}
		if (this.status === "bought" && status === "planned") {
			throw new Error("Already bought tickets.");
		}
		this.status = status;
	}

	public setNotes(notes: string | undefined): void {
		if (notes && notes.length > 280) {
			throw new Error("Notes cannot exceed 280 characters.");
		}

		if (this.status !== "attended") {
			throw new Error("Notes can only be updated for attended trips.");
		}
		this.notes = notes;
	}

	public getScreeningId(): number {
		return this.screeningId;
	}

	public getStatus(): TripStatus {
		return this.status;
	}

	public getNotes(): string | undefined {
		return this.notes;
	}
}
