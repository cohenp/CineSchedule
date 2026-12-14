import type { ScreeningData } from "../client/api";
import { weekMoves } from "../view/weekMoves";

import type { Planner } from "./planner";

type Drag = {
	pointer: number;
	source: HTMLElement;
	id: number;
	x: number;
	y: number;
	targets: Map<HTMLElement, ScreeningData>;
	ghost?: HTMLElement;
	frame?: number;
};

function dayKey(s: ScreeningData): string {
	const { year, month, day } = s.screeningDate;
	return [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

function slotLabel(s: ScreeningData): string {
	const { year, month, day } = s.screeningDate;
	const time = new Date(year, month - 1, day, 0, s.time).toLocaleString("en-CA", {
		weekday: "short",
		hour: "numeric",
		minute: "2-digit",
	});
	return [time, s.theatre.name, s.format, "$" + (s.priceCents / 100).toFixed(2)].join(" · ");
}

// Simultaneous alternatives at different theatres each need a distinct hit area.
function highlight(track: HTMLElement, slot: ScreeningData, column: number, columns: number): HTMLElement {
	const block = track.ownerDocument.createElement("div");
	const hour = Number.parseFloat(track.style.getPropertyValue("--hour-height"));
	const first = Number(track.style.getPropertyValue("--first-hour"));
	block.className = "week-target";
	block.dataset.targetId = String(slot.id);
	block.style.top = (slot.time / 60 - first) * hour + "px";
	block.style.height = (slot.film.runtime / 60) * hour + "px";
	block.style.left = "calc(" + (column * 100) / columns + "% + 2px)";
	block.style.width = "calc(" + 100 / columns + "% - 4px)";
	block.textContent = slotLabel(slot);
	track.append(block);
	return block;
}

function drawTargets(root: HTMLElement, drag: Drag, choices: ScreeningData[]): void {
	for (const track of root.querySelectorAll<HTMLElement>(".calendar-day-track[data-date]")) {
		const rows = choices.filter((s) => dayKey(s) === track.dataset.date);
		let index = 0;
		while (index < rows.length) {
			const start = index;
			let end = rows[index].time + rows[index].film.runtime;
			while (index < rows.length && rows[index].time < end) {
				end = Math.max(end, rows[index].time + rows[index].film.runtime);
				index++;
			}
			const group = rows.slice(start, index);
			group.forEach((s, i) => drag.targets.set(highlight(track, s, i, group.length), s));
		}
	}
}

export class WeekDrag {
	private readonly root: HTMLElement;
	private drag?: Drag;
	private suppressClick = false;
	private week = new Date();

	public constructor(
		private readonly plan: Planner,
		private readonly refresh: () => void,
	) {
		this.root = plan.el("schedule-calendar");
		this.root.addEventListener("pointerdown", (e) => this.start(e));
		this.root.addEventListener("pointermove", (e) => this.move(e));
		this.root.addEventListener("pointerup", (e) => this.end(e));
		for (const type of ["pointercancel", "lostpointercapture"] as const) {
			this.root.addEventListener(type, (e) => {
				if (this.drag?.pointer === e.pointerId) this.cancel();
			});
		}
		this.root.addEventListener(
			"click",
			(e) => {
				if (this.suppressClick && e.detail !== 0) {
					e.preventDefault();
					e.stopPropagation();
				}
				this.suppressClick = false;
			},
			true,
		);
		plan.document.addEventListener("keydown", (e) => {
			if (e.key === "Escape") this.cancel();
		});
		plan.document.defaultView?.addEventListener("blur", () => this.cancel());
	}

	public alternatives(week: Date): ScreeningData[] {
		this.week = new Date(week);
		return [...this.moves().values()].flat();
	}

	private moves(): Map<number, ScreeningData[]> {
		const p = this.plan;
		return weekMoves(p.draftScreenings, p.screenings, p.bought, this.week);
	}

	private start(e: PointerEvent): void {
		if (this.drag || e.button !== 0 || e.isPrimary === false) return;
		this.suppressClick = false;
		const source =
			e.target instanceof Element && e.target.closest<HTMLElement>('.calendar-screening[data-movable="true"]');
		if (!source) return;
		const id = Number(source.dataset.screeningId);
		source.setPointerCapture?.(e.pointerId);
		this.drag = { source, id, pointer: e.pointerId, x: e.clientX, y: e.clientY, targets: new Map() };
	}

	private move(e: PointerEvent): void {
		const drag = this.drag;
		if (!drag || drag.pointer !== e.pointerId) return;
		if (!drag.ghost) {
			if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
			this.suppressClick = true;
			drawTargets(this.root, drag, this.moves().get(drag.id) ?? []);
			drag.source.classList.add("week-origin");
			drag.ghost = this.plan.document.createElement("div");
			drag.ghost.className = "week-ghost";
			this.plan.document.body.append(drag.ghost);
			this.autoScroll(drag);
		}
		drag.x = e.clientX;
		drag.y = e.clientY;
		this.hover(drag);
	}

	private target(x: number, y: number): HTMLElement | undefined {
		return this.plan.document.elementFromPoint(x, y)?.closest<HTMLElement>(".week-target") ?? undefined;
	}

	private hover(drag: Drag): void {
		const ghost = drag.ghost;
		if (!ghost) return;
		const hit = this.target(drag.x, drag.y);
		for (const el of drag.targets.keys()) el.classList.toggle("week-target-active", el === hit);
		const slot = hit && drag.targets.get(hit);
		const count = drag.targets.size;
		ghost.textContent = slot
			? "Move to " + slotLabel(slot)
			: count
				? "Drop on a highlighted showtime · " + count + " available"
				: "No compatible showtimes this week";
		const win = this.plan.document.defaultView;
		if (!win) return;
		ghost.style.left = Math.max(4, Math.min(win.innerWidth - ghost.offsetWidth - 6, drag.x + 14)) + "px";
		ghost.style.top =
			(drag.y + ghost.offsetHeight + 20 > win.innerHeight ? drag.y - ghost.offsetHeight - 14 : drag.y + 16) + "px";
	}

	private autoScroll(drag: Drag): void {
		const win = this.plan.document.defaultView;
		const scroller = drag.source.closest<HTMLElement>(".calendar-week-scroll");
		if (!win?.requestAnimationFrame || !scroller) return;
		const tick = (): void => {
			if (this.drag !== drag) return;
			if (!drag.source.isConnected) return this.cancel();
			const box = scroller.getBoundingClientRect();
			const dx = drag.x < box.left + 36 ? -10 : drag.x > box.right - 36 ? 10 : 0;
			const dy = drag.y < 42 ? -12 : drag.y > win.innerHeight - 42 ? 12 : 0;
			if (dx) scroller.scrollLeft += dx;
			if (dy) win.scrollBy(0, dy);
			if (dx || dy) this.hover(drag);
			drag.frame = win.requestAnimationFrame(tick);
		};
		drag.frame = win.requestAnimationFrame(tick);
	}

	public cancel(): void {
		const drag = this.drag;
		if (!drag) return;
		this.drag = undefined;
		if (drag.frame !== undefined) this.plan.document.defaultView?.cancelAnimationFrame(drag.frame);
		if (drag.source.hasPointerCapture?.(drag.pointer)) drag.source.releasePointerCapture(drag.pointer);
		drag.source.classList.remove("week-origin");
		drag.ghost?.remove();
		for (const target of drag.targets.keys()) target.remove();
	}

	private end(e: PointerEvent): void {
		const drag = this.drag;
		if (!drag || drag.pointer !== e.pointerId) return;
		const hit = drag.ghost && this.target(e.clientX, e.clientY);
		const slot = hit && drag.targets.get(hit);
		this.cancel();
		if (!drag.ghost) return;
		if (slot) void this.swap(drag.id, slot);
		else
			this.plan.el("schedule-message").textContent = drag.targets.size
				? "No change. Drop on a highlighted showtime to switch."
				: "No other compatible screenings of this film this week.";
	}

	private async swap(id: number, slot: ScreeningData): Promise<void> {
		const p = this.plan;
		const message = p.el("schedule-message");
		if (
			!this.moves()
				.get(id)
				?.some((s) => s.id === slot.id)
		) {
			message.textContent = "That showtime is no longer available. Your draft is unchanged.";
			return;
		}
		const ids = p.draft.map((old) => (old === id ? slot.id : old));
		if (!(await p.preview(ids, message))) return;
		this.refresh();
		const moved = this.root.querySelector<HTMLElement>('[data-screening-id="' + slot.id + '"]');
		moved?.focus({ preventScroll: true });
		moved?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
		message.textContent =
			slot.film.title + " moved to " + slotLabel(slot) + (p.changed ? ". Save Changes to keep it." : ".");
	}
}
