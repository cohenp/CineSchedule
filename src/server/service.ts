import { CinemaLog } from "../model/cinemaLog";
import { ScreeningCollection } from "../model/screeningCollection";
import { loadCinemaLog } from "./cinemaLogPersistence";
import { jsonToCollection, loadScreeningCollection } from "./screeningCollectionPersistence";

/**
 * The state your handlers work on. Every handler receives this state.
 *
 * Currently, just a name. In Phase 2, you can make it contain any model
 * elements you need to share across your system.
 */
export type AppService = {
	name: "210-project";
	collection: ScreeningCollection;
	collectionFilePath: string;
	cinemaLog: CinemaLog;
	cinemaLogFilePath: string;
};

/**
 * Builds the service the server runs with. `start.ts` calls it
 * when the server is started. In Phase 2, load saved state from
 * disk here. Tests build their own AppService to control their state.
 *
 * @returns the service handlers will be given
 */
export async function startService(
	collectionFilePath = "data/screenings.json",
	scheduleFilePath = "data/schedule.json",
	cinemaLogFilePath = "data/cinemaLog.json",
): Promise<AppService> {
	const collection = await loadScreeningCollection(collectionFilePath);

	if (!collection.ok) {
		throw new Error(`Failed to load screening collection: ${collection.error}`);
	}

	const cinemaLog = await loadCinemaLog(cinemaLogFilePath, collection.value, scheduleFilePath);

	if (!cinemaLog.ok) {
		throw new Error(`Failed to load CinemaLog: ${cinemaLog.error}`);
	}

	return {
		name: "210-project",
		collection: collection.value,
		collectionFilePath,
		cinemaLog: cinemaLog.value,
		cinemaLogFilePath,
	};
}
