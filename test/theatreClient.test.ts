import { expect, test, vi } from "vitest";
import type { FetchLike } from "../src/client/api";
import { HttpCinemaApi } from "../src/client/cinemaApi";

test("loads an empty profile, sets a home venue and accepts clearing it", async () => {
	const fetchLike = vi
		.fn<FetchLike>()
		.mockResolvedValueOnce(Response.json({ favourites: [] }))
		.mockResolvedValueOnce(Response.json({ favourites: [3], home: 6 }))
		.mockResolvedValueOnce(Response.json({ favourites: [3] }));
	const api = new HttpCinemaApi(fetchLike);
	expect(await api.theatrePreferences()).toEqual({ ok: true, value: { favourites: [] } });
	expect(fetchLike).toHaveBeenNthCalledWith(1, "theatre-preferences");
	expect(await api.changeTheatre(6, "home")).toEqual({ ok: true, value: { favourites: [3], home: 6 } });
	expect(fetchLike).toHaveBeenNthCalledWith(
		2,
		"theatre-preferences",
		expect.objectContaining({
			method: "PUT",
			body: JSON.stringify({ id: 6, action: "home" }),
		}),
	);
	expect(await api.changeTheatre(6, "clearHome")).toEqual({ ok: true, value: { favourites: [3] } });
});

test("preserves the server's duplicate favourite error", async () => {
	const error = "You already favourited this theatre.";
	const api = new HttpCinemaApi(() => Promise.resolve(Response.json({ error }, { status: 409 })));
	expect(await api.changeTheatre(8, "favourite")).toEqual({ ok: false, error });
});

test.each([
	null,
	{},
	{ favourites: "1" },
	{ favourites: [1, 1] },
	{ favourites: [1.5] },
	{ favourites: [-1] },
	{ favourites: [2], home: null },
	{ favourites: [], home: "2" },
	{ favourites: [Number.MAX_SAFE_INTEGER + 1] },
])("rejects invalid response %j on both read and write", async (body) => {
	const api = new HttpCinemaApi(() => Promise.resolve(Response.json(body)));
	expect((await api.theatrePreferences()).ok).toBe(false);
	expect((await api.changeTheatre(1, "unfavourite")).ok).toBe(false);
});
