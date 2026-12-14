// A type representing a theatre. Includes an id, name, address, and website URL.
export class Theatre {
	private id: number;
	private name: string;
	private address: string;
	private websiteURL: string;

	/** Creates a new Theatre object with the given id, name, address, and website URL.
	 *
	 * @param id: The id of the theatre
	 * @param name: The name of the theatre
	 * @param address: The address of the theatre
	 * @param websiteURL: The website URL of the theatre
	 */

	public constructor(id: number, name: string, address: string, websiteURL: string) {
		this.id = id;
		this.name = name;
		this.address = address;
		this.websiteURL = websiteURL;
	}

	public getId(): number {
		return this.id;
	}

	public getName(): string {
		return this.name;
	}

	public getAddress(): string {
		return this.address;
	}

	public getWebsiteURL(): string {
		return this.websiteURL;
	}
}
