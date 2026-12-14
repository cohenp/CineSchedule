# CPSC 210 Project
## Cohen Presocd

## Running CineSchedule

With Node 24 and the dependencies installed, run `npm start` and open [CineSchedule](http://localhost:3000/). On a fresh checkout, install dependencies with `pnpm install` first. A local `.env` file with `TMDB_TOKEN` enables poster lookup. The app also works without it.

- Discover shows upcoming Vancouver screenings from `data/screenings.json`. The supplied listings end on February 8, 2027.
- Adding, switching, removing or generating screenings changes a draft. It survives navigation within the app. Choose **Save Changes** before refreshing or closing the tab. Bought tickets stay on the schedule when clearing a draft.
- The generator keeps existing bookings. A future booking within the selected dates counts toward the requested films. Films may start exactly when another ends.
- Once a film has finished, confirm attendance from Schedule or History. Ticket status, attendance, watchlist changes, and notes save immediately to `data/cinemaLog.json`.
- Run `npm test`, `npm run build` and `npm run lint` to verify changes.

## Project outline

This app is a movie-planning and discovery platform designed for Vancouver moviegoers who regularly visit the many independent cinemas around the city.

Instead of having to check the websites of each of these theatres, users can browse screenings across Vancouver in one place. Each screening includes key information such as the location, showtime, runtime, ticket price, format (standard, IMAX, 70mm etc.), as well as basic information about the film itself, including director, synopsis, rating and more. 

Users can add screenings to a personal movie schedule and see their entire day, week, or month of planned films in one place. The app prevents users from double booking and scheduling overlap.

Users can also view all available showtimes for a specific film, making it easy to find a screening that fits their schedule. Additional features could include personal watchlist (get notified when a screening is available), favourite theatres, and tools for easily automatically creating a clear schedule based on a list of films you wish to see. The goal is to make a useful app for cinephiles and casual moviegoers alike to navigate the independent cinema landscape easily. 


## User Interview: 

I interviewed my friend, a UBC Film Society member who regularly attends films both at the major chains (Cineplex, Landmark), as well as the smaller independent arthouse theatres like the Rio and Vancouver International Film Center. They identified the major challenge of having to check 4-5 different websites when looking for a film to watch. He told me he wished it was easier to browse future films, but also to be able to easily save the screenings/films he was interested in. He also suggested that I should include UBC's own Norm Theatre, which I hadn't thought of yet. Overall, after the interview reinforced that I should focus the application on bringing theatre listings together in one place and allowing users to build a personal schedule of screenings they are interested in.


## User Stories: 

### Story 1: Viewing personal film schedule 

#### Statement: 

> As a moviegoer I want to view my upcoming film schedule, so that I can see what screenings I have planned.


#### Success Criteria: 

* Given a user has added three screenings to their schedule, they should see all three screenings placed on the correct days with film title, theatre, start time and runtime.

* Given a user has screenings on multiple weeks, when they view their schedule for a specific week, then only the screenings scheduled for that day are displayed.

* Given a user has no screenings scheduled, when they view their schedule, then display an empty schedule rather than an error.

* Given a schedule, when a user selects a specific date range, then the application displays the schedule in that date range.


#### Error Criteria: 

* Given a user requests their schedule for a date range where the end date is before the start date, when they view the schedule, then the application reports an invalid date range error.

### Story 2: Add, Remove and Edit screenings

#### Statement

> As a moviegoer I want to add and remove screenings from my personal schedule, as well as edit a screening to a different time, so that I can plan which screenings I want to attend. 

#### Success Criteria

* Given a screening is available, when a user adds it to their personal schedule, then it will show up on the schedule at the time selected.

* Given a screening in the users schedule, when they remove it then it will no longer be on the personal schedule.

* Given a screening is already selected, when the user tries to move it to a different available time slot, then it will appear at the new time on the schedule 

#### Error Criteria

* Given a screening is already in the users schedule, when the user attempts to add it again, then they get an error informing them they have already selected it 

* Given a screening happening overlapping with a screening already in the users schedule, when the users attempts to add it, they will get an error reporting that they cannot add an overlapping screening. 

* Given a screening already selected, when the user tries to move it to a timeslot where the film is not being screened, then they will get an error saying there is no screenings at this time.

### Story 3: Find film screenings

#### Statement 

> As a moviegoer, I want to browse, search and filter available screenings, so that I can quickly find films and showtimes that work for me. 

#### Success Criteria 

* Given multiple screenings are available, when a user views all screenings, they will see all future screenings at any location, any time.

* Given multiple screenings are available, when a user searches for a specific film title, then only screenings for that film will display

* Given multiple screenings are available at different dates, when a user selects a specific date/range/specific time (2pm on Tuesday), then only screenings occurring on that date/range/time are displayed

* Given multiple screenings at different theatres are available, when a user selects a specific theatre, then only screenings at that theatre are displayed

* Given a film has multiple upcoming screenings, when a user views that film, then all available showtimes for that film are displayed

* Note: These can stack (user can filter to specific film at specific theatre at specific time) and only screenings that meet criteria will be displayed

#### Error Criteria 

* Given no screenings match a user's search or filters, when the user performs the search, then the application displays a message indicating that no matching screenings were found.

* Given a user searches for a film in a specific date range, when the end date is before the start date, then the application returns an error


### Story 4: Generate a Movie Schedule 

#### Statement

As a moviegoer, I want to automatically generate a schedule from the films I want to see, so that I can find a combination of screenings that fits. 

#### Success Criteria:

* Given a user has selected multiple films that they want to see, a date range, and each film has an available screening in that range, when they ask the application to generate a schedule, then the film creates a schedule containing compatible screenings for those films


#### Error Criteria: 

* Given a user has selected desired films and date range, when there is no possible combination of screenings without overlap, then the application reports that a schedule cannot be created. 

### Story 5: Saving a Screning Schedule 

#### Statement

As a moviegoer, I want my personal film schedule to be saved so I can keep my planned screenings after the server restarts. 

#### Success Criteria:

* Given I have added screenings to my personal schedule, when the schedule is saved, then all selected screenings and their details are preserved.

* Given I have modified my personal schedule by adding, removing, or editing screenings, when the changes are saved, then the saved schedule reflects those changes.

* Given my schedule has been saved successfully, then it can be restored when the application is restarted.


#### Error Criteria: 

* Given a user tries to save a scheudle with overlapping screenings, the data will not be saved and instead reverted to last save state 

### Story 6: Loading and Restoring a Screening Scheudle 

#### Statement: 
As a moviegoer, I want my previously saved personal movie schedule to be restored when I open the application, so that I can continue planning without having to select all my screenings again.

#### Success Criteria: 

* Given a valid saved personal schedule exists, when the application starts, then my schedule is restored with the correct screenings, dates, times, theatres, and formats.

* Given no saved personal schedule exists, when the application starts, then I begin with an empty personal schedule.

* Given my saved schedule is restored, then I can continue adding, removing, and editing screenings.

#### Error Criteria

* Given the saved schedule cannot be read or contains invalid data, when the application attempts to restore it, then an error is reported rather than silently restoring invalid data.


### Story 7: Status of films and screenings

#### Statement: 

> As a moviegoer, I want to mark a screening as interested, planned, bought or attended, and add a short note so I can keep a record of my cinema trips


#### Success Criteria: 

* Given a film exists in the screening collection, a user can mark it as "interested" and it will be added to a "interested" list outside of the users schedule. 

* Given a screening is added to a users schedule, it will automatically update the status to "planned".

* Given a screening is in a schedule, the user can change its status to "bought" after they buy tickets for the screening. These screenings will be marked with a ticket icon so the user can tell what trips they have paid for.

* Given a user finishes a screening, they can updated the status to "attended". These screenings will be moved to the past visits page where users can review their past cinema trips, along with notes they left on them


#### Error Criteria: 

* Given a screening has passed, when a user tries to mark it as "interested", "planned" or "bought", the application will refuse and alert the user the screening has passed and they can only mark it as "attended".

* Given a screening is upcoming, when a user tries to mark it as attended, the application will notify the screening has not happened yet.

* Given a screening is in the users scheudle, when a user tries to change its status to "interested", then the application reports that the screening is already planned and they must remove it from the schdeule. 



### Story 8: Notes and visit history 

#### Statement: 

> As a moviegoer, I want to add a short note to a cinema trip I attended and be able to see my past visits and analytics


#### Success Criteria: 

* Given I have attended a screening, when I add a note such as “Went with Sam”, then the note is saved with that trip.

* Given I have attended several screenings, when I open my past trips, then they are listed by date with their notes.

* Given a user looks at their timeline, they can easily get a summary of each month, including how many total cinema trips they went on, how much they spent in total, which theatres they attended, and which days they most often went.

* Given a screening marked as "attended" and moved to the timeline, the user can delete the log in case they accidently updated its status to "attended".


#### Error Criteria: 

* Given a trip is not attended, when I try to add a note to it, then the application refuses the change with a 409 and no note is saved.

* Given a note is longer than 280 characters, when I save it, then the application refuses it with a 400.

Final Design
Main classes and dependencies
The application is divided into a TypeScript domain model, a server/API layer, a persistence layer, and a browser frontend.
- Film, Theatre, ScreeningDate, and Screening represent the basic cinema data. A Screening holds a Film, a Theatre, its date, format, time, price, and ticket URL. Its getter methods, such as getFilm(), getTheatre(), and getScreeningDate(), allow other model classes to inspect a screening without directly changing its fields.

- ScreeningCollection stores the available screenings. getScreenings(), getScreeningsById(), and filterScreenings(criteria) support discovery and filtering. It depends on Screening and the ScreeningCriteria type, but not on any frontend elements.

- Schedule represents a selected set of screenings. Its overlaps() method compares start times and film runtimes to prevent conflicting bookings. addScreening(), removeScreening(), and editSchedule() return updated schedules; getScreeningsByDateRange() supports date-based queries. generateSchedule() uses a ScreeningCollection, a starting Schedule, selected Film objects, and a date range to find a compatible set of showtimes.

- CinemaLog manages the user's personal planning data, including their schedule, interested films, and trips. Its operations include buildSchedule(), commitSchedule(), markFilmInterested(), markBought(), markAttended(), and methods to retrieve trips and history. It depends on the screening collection and schedule model so that the same screening IDs and scheduling rules are used for personal data.

- Server handlers and AppService connect HTTP requests to the model. AppService holds the shared ScreeningCollection and CinemaLog. Handlers such as filterScreenings, saveDraftSchedule, generateScheduleHandler, markTripBought, and markTripAttended validate inputs, call model operations, and return HTTP responses. The routes table connects URL paths to those handlers. The persistence functions load the screening collection and cinema log from JSON and save changes to disk. For updates to the cinema log, handlers first modify a draft copy, save it, and then replace the in-memory log after saving succeeds.

- Frontend API and UI classes depend on the server rather than calling model methods directly. api.ts sends requests and validates response data; CinemaApi and HttpCinemaApi expose these operations to the UI. Dashboard coordinates page navigation, API calls, loaded data, saved and draft screening IDs, and user actions. It uses components such as FilmGrid, FilmDetails, ScreeningFilterPanel, ScheduleCalander, and GenerateSchedulePanel to display individual parts of the interface. For example, FilmDetails reports a button click through a callback; Dashboard calls CinemaApi, then refreshes the displayed status.

Strengths
1. Scheduling rules are centralized in the model. The overlap calculation belongs to Schedule.overlaps(), and both manually editing a schedule and generating one use the schedule model. Adding another interface for creating schedules, such as a mobile client, would not require reimplementing collision detection. It could send screening IDs to the same API and receive consistent validation.

2. The UI is separated from API requests and persistence. FilmDetails and the other display components build HTML and report user actions through callbacks, while Dashboard coordinates those actions through CinemaApi. The server handlers, rather than the UI, own the saved CinemaLog. This makes changes such as redesigning the film details cards or replacing the HTTP implementation with a test double easier without rewriting the scheduling model.

3. Draft schedules and save-before-commit persistence reduce accidental changes. The frontend maintains draftScreeningIDs separately from savedScreeningIDs, so users can preview a schedule before saving or discard edits. On the server, cinema-log updates are applied to a draft copy and only assigned to service.cinemaLog after saveCinemaLog() succeeds. This provides a clear place to validate a change and handle a failed save without immediately replacing the active state.

Weaknesses and possible improvements

1. Filtering has to be kept consistent across several layers. A new filter, such as accessibility options or a minimum ticket price, would require updating the ScreeningCriteria model type and ScreeningCollection.filterScreenings(), the filterScreenings HTTP handler's query parsing, the frontend ScreeningFilters and query builder, and the ScreeningFilterPanel inputs. Forgetting one part could produce a control that appears in the UI but has no effect on the results. This could be improved by defining a shared filter schema and validation rules, then deriving the frontend controls and request parsing from that schema where practical.

2. Saved user data is tied to a single cinema log and JSON-file persistence. AppService holds one CinemaLog and its file path, and the handlers call saveCinemaLog() directly. Supporting multiple user accounts, separate schedules per user, or database storage would therefore require changes across service initialization and multiple write handlers, not just one persistence function. A future improvement would be to introduce a CinemaLogRepository interface with methods for loading and saving a particular user's log, then provide file-backed and database-backed implementations. Handlers could depend on that interface instead of a specific JSON file.

