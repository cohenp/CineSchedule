# Screening Service API
Every response body is JSON. Every failure response has the body `{ "error": "<message>" }`, where the message says what was wrong.

A screenings shape is as follows:
{
  "id": number,
  "film": { "id": number, "title": string, "year": number, "director": string,
            "synopsis": string, "runtime": number,
            "ratings": [{ "source": string, "score": number, "scale": number }],
            "genres": [string] },
  "theatre": { "id": number, "name": string, "address": string, "websiteURL": string },
  "screeningDate": { "year": number, "month": number, "day": number },
  "format": string,
  "time": number,
  "priceCents": number,
  "ticketURL": string
}


## `GET /health`
Reports the service is running
| | |
|---|---|
| Method | `GET` |
| Path | `/health` |
| Parameters | none |
| Success | `200` with `{ "ok": true, "service": string}` |
| Failures | none |

## `GET /screenings`
Lists every screening in the screening collection.
| | |
|---|---|
| Method | `GET` |
| Path | `/screenings` |
| Parameters | none |
| Success | `200` with an array of screenings. Empty array if screening collection is empty, not an error. |
| Failures | none |

## `GET /screenings/filter`
Filters screening collection based on criteria
| | |
|---|---|
| Method | `GET` |
| Path | `/screenings/filter` |
| Parameters | all optional: `filmID`: comma-separated integers that match filmID's, `theatreID`: comma-separated integers that match theatreID's, `format`: comma-separated format names matching one of the valid formats: `"Standard", "IMAX" , "70mm" , "35mm" , "DBOX" , "IMAX 70mm" , "3D" , "Dolby Vision" , "4DX" , "DCP" , "ScreenX" , "Vista Vision"` , `time`: integer from 0 to 1439, `runtime`: positive integer, matches films at most this many minutes long, `startYear`, `startMonth`, `startDay`, `endYear`, `endMonth`, `endDay`: an inclusive date range for screenings. Must include all six numbers.|
| Success | `200` with an array of screenings that match specified criteria. Every screening must match every criteria. If no screenings match criteria, returns an empty array, not an error. |
| Failures | `400` `{"error": "Invalid film IDs"}` when `filmID` has a non-negative integers (checked first). `400` `{"error": "Invalid theatre IDs"}` when `theatreID` has a non-negative integers. `400` `{"error": "Invalid format"}` when `format` has an invalid format. `400` `{"error": "Invalid time"}` when `time` is not an integer between 0 and 1439 inclusive. `400` `{"error": "Invalid runtime"}` when `runtime` is not a positive integer. `400` `{"error": "Provide all six date parameters"}` when some date fields are missing. `400` `{"error": "Invalid date"}` when one of the date fields is not an integer or out of range. `400` `{ "error": "End date must not be before start date" }` when the end date is earlier than the start date.|


## `GET /screenings/:screeningId`
Finds a film with the specified screeningId in the screening collection.
| | |
|---|---|
| Method | `GET` |
| Path | `/screenings/:screeningId` |
| Parameters | `screeningId`: an integer 0 or greater |
| Success | `200` with a screening. |
| Failures | `400` `{ "error": "Invalid screening ID" }` when `screeningId` is not a non-negative integer (checked first). `404` `{ "error": "Screening not found" }` when no screening has that id. |

## `GET /schedule`
Lists the screenings in a personal schedule.
| | |
|---|---|
| Method | `GET` |
| Path | `/schedule` |
| Parameters | none |
| Success | `200` with an array of screenings sorted by date and time. Empty array if schedule is empty, not an error. |
| Failures | none |


## `GET /schedule/filter`
Filters personal schedule by date range.
| | |
|---|---|
| Method | `GET` |
| Path | `/schedule/filter` |
| Parameters | All required: `startYear`, `startMonth`, `startDay`, `endYear`, `endMonth`, `endDay`: integers. Month is `1` to `12`, day is `1` to `31`. No check for impossible days (Feb 31st) |
| Success | `200` with an array of screenings. Empty array if no screenings fall in that range, not an error. |
| Failures | `400` `{ "error": "Start and end dates are required." }` when any parameter is missing (checked first). `400` `{ "error": "Date parameters must not be empty." }` when any parameter is an empty string. `400` `{ "error": "Date parameters must be integers." }` when any parameter is not an integer. `400` `{ "error": "Invalid screening date. ..." }` when a month or day is out of range. The message comes from the `ScreeningDate` constructor, which throws the specific error message if month or day is invalid. `400` `{ "error": "End date must be on or after start date." }` when the end date is earlier than the start date. |

## `POST /schedule/generate`
Attempts to generate a valid schedule from a list of films and a date range
| | |
|---|---|
| Method | `POST` |
| Path | `/schedule/generate` |
| Body | JSON object: `{ "filmIDs": number[], "startYear": number, "startMonth": number, "startDay": number, "endYear": number, "endMonth": number, "endDay": number }` every field is required. `filmIDs` are non-negative integers. Dates are non-negative valid integers. |
| Success | `200` with the new schedule |
| Failures | `400` `{ "error": "Request body must be an object." }` when the body is missing or not a JSON object (checked first). `400` `{ "error": "filmIDs must be an array of valid film IDs." }` when filmIDs is not an array of non-negative integers. `400` `{ "error": "Date parameters must be integers." }` when any date field is missing or not an integer. `400 { "error": "End date must be on or after start date." }` when the end date is earlier than the start date. `400` `{ "error": "Film with ID <id> was not found." }` when a given film ID does not exist. `409` `{ "error": "Could not generate a valid schedule with the given films and date range." }` when film ID's and date range is valid, but no non-overlapping combination exists with current schedule. `500` `{ "error": string }` when the new schedule could not be saved. The current schedule is unchanged. |

## `POST /schedule/:screeningId`
Adds screening with given ID to personal schedule. 
| | |
|---|---|
| Method | `POST` |
| Path | `/schedule/:screeningId` |
| Parameters | `screeningId`: an integer 0 or greater |
| Success | `200` with the updated schedule.|
| Failures | `400` `{ "error": "Invalid screening ID" }` when `screeningId` is not a non-negative integer (checked first). `404` `{ "error": "Screening not found" }` when no screening has that id. `409` `{ "error": "Screening overlaps with an existing screening." }` when the screening ID is valid but overlaps with a screening already in the schedule. This includes the same screening added twice, since it overlaps with itself. `500` `{ "error": string }` when the new schedule could not be saved. The current schedule is unchanged. |

## `DELETE /schedule/:screeningId`
Removes screening with given ID from personal schedule
| | |
|---|---|
| Method | `DELETE` |
| Path | `/schedule/:screeningId` |
| Parameters | `screeningId`: an integer 0 or greater |
| Success | `200` with the updated schedule.|
| Failures | `400` `{ "error": "Invalid screening ID" }` when `screeningId` is not a non-negative integer (checked first). `404` `{ "error": "Screening not found in schedule" }` when no screening has that id in the schedule. `500` `{ "error": string }` when the new schedule could not be saved. The current schedule is unchanged. |



## `PUT /schedule/:screeningId`
Replaces a scheduled screening with another screening, then saves. The old screening is removed, and the new one is checked for overlaps against the rest of the schedule.
| | |
|---|---|
| Method | `PUT` |
| Path | `/schedule/:screeningId` |
| Parameters | `screeningId`: an integer `0` or greater |
| Body | JSON object: `{"newScreeningId": number}`, the id of the new screening to put in place |
| Success | `200` with the updated schedule.|
| Failures |`400` `{ "error": "Invalid screening ID" }` when the path id is not a non-negative integer (checked first). `400` `{ "error": "Expected a newScreeningId in the request body" }` when the body is missing, not an object, or has no `newScreeningId`. `400` `{ "error": "Invalid replacement screening ID" }` when `newScreeningId` is not a non-negative integer. `404` `{ "error": "Screening not found in schedule" }` when the screening id is not in the schedule. `404` `{ "error": "Replacement screening not found" }` when `newScreeningId` is not in the collection. `409` `{ "error": "Screening overlaps with an existing screening." }` when both screening ID's are valid, but the replacement overlaps another scheduled screening. The schedule is unchanged with the original screening not deleted. `500` `{ "error": string }` when the save fails. The schedule is unchanged. |

## Persistence

The personal schedule is saved to a JSON file after every change that succeeds (generating schedule, adding screenings, removing and editing), and loaded once when the server starts. After a restart, `GET /schedule` returns the schedule as it was after the last successful change.

If the schedule file does not exist, the schedule starts empty. A file that cannot be read, is not valid JSON, or breaks a rule (an unknown screening format, two screenings with the same id, or overlapping screenings) stops the server at startup with an error.

The screening collection is loaded from its own file at startup. The user has no way to change it, so its invariants do not need to be checked. A missing screening collection file starts with no screenings.