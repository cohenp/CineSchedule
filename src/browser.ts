import { HttpCinemaApi } from "./client/cinemaApi";
import { Dashboard } from "./ui/dashboard";

const api = new HttpCinemaApi(fetch);
const dashboard = new Dashboard(document, api);

void dashboard.start();
