import { z } from "zod";
import { Film } from "../model/film";
import { FORMATS, type Format, Screening, ScreeningDate } from "../model/screening";
import { Theatre } from "../model/theatre";

const id = z.int().nonnegative();
const webAddress = z.url({ protocol: /^https?$/ });
const rating = z
	.object({
		source: z.string().trim().min(1),
		score: z.number().nonnegative(),
		scale: z.number().positive(),
	})
	.refine((r) => r.score <= r.scale, "Rating exceeds scale.");

const screeningSchema = z.object({
	id,
	time: z.int().min(0).max(1439),
	priceCents: z.int().nonnegative(),
	ticketURL: webAddress,
	format: z.enum(FORMATS),
	film: z.object({
		id,
		title: z.string().min(1),
		year: z.int().positive(),
		director: z.string(),
		synopsis: z.string(),
		runtime: z.int().positive(),
		ratings: z.array(rating),
		genres: z.array(z.string()),
	}),
	theatre: z.object({
		id,
		name: z.string().min(1),
		address: z.string(),
		websiteURL: webAddress,
	}),
	screeningDate: z.object({ year: z.int(), month: z.int(), day: z.int() }),
});

export function parseScreening(json: unknown): Screening {
	const s = screeningSchema.parse(json);
	const { film: f, theatre: t, screeningDate: d } = s;
	return new Screening(
		s.id,
		new Film(f.id, f.title, f.year, f.director, f.synopsis, f.runtime, f.ratings, f.genres),
		new Theatre(t.id, t.name, t.address, t.websiteURL),
		new ScreeningDate(d.year, d.month, d.day),
		s.format as Format,
		s.time,
		s.priceCents,
		s.ticketURL,
	);
}
