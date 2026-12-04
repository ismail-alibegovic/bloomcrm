"use client";

import React from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import { format } from "date-fns";
import { formatClinicShortWeekday } from "@/lib/i18n/format";

export interface FullCalendarEventItem {
  id: string;
  title: string;
  start: string;
  end: string;
  backgroundColor: string;
  borderColor: string;
}

export default function FullCalendarView({
  view,
  locale,
  anchorDate,
  editable,
  events,
  emptyDayTitle,
  onEventClick,
  onDateClick,
  onEventMove,
}: {
  view: "week" | "month" | "agenda";
  locale: "bs" | "en";
  anchorDate: Date;
  editable: boolean;
  events: FullCalendarEventItem[];
  emptyDayTitle: string;
  onEventClick: (eventId: string) => void;
  onDateClick: (date: Date, timeStr: string) => void;
  onEventMove: (eventId: string, start: Date | null, end: Date | null) => void;
}) {
  return (
    <FullCalendar
      plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
      initialView={
        view === "week"
          ? "timeGridWeek"
          : view === "month"
            ? "dayGridMonth"
            : "listWeek"
      }
      key={`${view}-${locale}-${format(anchorDate, "yyyy-MM-dd")}`}
      initialDate={anchorDate}
      firstDay={1}
      nowIndicator={true}
      headerToolbar={false}
      slotMinTime="08:00:00"
      slotMaxTime="19:00:00"
      slotLabelFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
      eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
      dayHeaderContent={(args) => {
        const dayLabel = formatClinicShortWeekday(args.date.getDay(), locale);
        if (view === "month") return dayLabel;
        const d = String(args.date.getDate()).padStart(2, "0");
        const m = String(args.date.getMonth() + 1).padStart(2, "0");
        return locale === "bs" ? `${dayLabel} ${d}.${m}.` : `${dayLabel} ${m}/${d}`;
      }}
      noEventsContent={emptyDayTitle}
      allDaySlot={false}
      editable={editable}
      selectable={editable}
      events={events}
      eventClick={(info) => onEventClick(info.event.id)}
      dateClick={(info) => {
        const hhmm = format(info.date, "HH:mm");
        onDateClick(info.date, hhmm === "00:00" ? "09:00" : hhmm);
      }}
      eventDrop={(info) => onEventMove(info.event.id, info.event.start, info.event.end)}
      eventResize={(info) => onEventMove(info.event.id, info.event.start, info.event.end)}
      height={620}
    />
  );
}
