import { Result } from "../result";

const posterCache = new Map<string, string | undefined>();

export async function getPoster(title: string, year: number): Promise<Result<string | undefined, string>> {
	const token = process.env.TMDB_TOKEN;
	const key = `${title}-${year}`;

	if (posterCache.has(key)) {
		return { ok: true, value: posterCache.get(key) };
	}

	if (!token) {
		return { ok: true, value: undefined };
	}

	const url = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(title)}&year=${year}`;

	try {
		const response = await fetch(url, {
			signal: AbortSignal.timeout(5000),
			headers: {
				authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
			},
		});
		if (!response.ok) {
			return { ok: false, error: `TMDB API request failed with status ${response.status}` };
		}

		const data = await response.json();

		const posterPath = data.results?.[0]?.poster_path;

		if (!posterPath) {
			posterCache.set(key, undefined);
			return { ok: true, value: undefined };
		}

		posterCache.set(key, `https://image.tmdb.org/t/p/w500${posterPath}`);
		return { ok: true, value: `https://image.tmdb.org/t/p/w500${posterPath}` };
	} catch (error) {
		return { ok: false, error: `Failed to fetch poster: ${error}` };
	}
}
