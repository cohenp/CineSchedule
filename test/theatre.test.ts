import { describe, expect, test } from "vitest";
import { Theatre } from "../src/model/theatre";

describe("Theatre", () => {
	test("should create a new Theatre object with the given id, name, address, and website URL", () => {
		const result = new Theatre(1, "Cineplex", "123 Main St", "https://www.cineplex.com");
		expect(result).to.deep.equal({
			id: 1,
			name: "Cineplex",
			address: "123 Main St",
			websiteURL: "https://www.cineplex.com",
		});
	});
});
