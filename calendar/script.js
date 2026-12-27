/**
 * Sends the next week of your Google calendars to Home Dashboard. It can only read them.
 *
 * It belongs in a project at https://script.google.com, where it runs as you. Whoever has the web app's link can
 * read these events, so treat the link like a password.
 */
var DAYS = 8;
var MOST_EVENTS = 250;

function doGet() {
  var answer;
  try {
    answer = { events: readEvents(new Date()) };
  } catch (error) {
    answer = { problem: "The calendar script had a problem: " + error.message };
  }
  return ContentService.createTextOutput(JSON.stringify(answer)).setMimeType(ContentService.MimeType.JSON);
}

function readEvents(now) {
  var day = 24 * 60 * 60 * 1000;
  // From yesterday, so that an all-day event is found whatever time zone it is in.
  var from = new Date(now.getTime() - day);
  var until = new Date(now.getTime() + DAYS * day);
  var found = [];
  CalendarApp.getAllCalendars().forEach(function (calendar) {
    // Only the ones that are ticked in Google Calendar.
    if (!calendar.isSelected() || calendar.isHidden()) return;
    var name = calendar.getName();
    var color = calendar.getColor();
    calendar.getEvents(from, until).forEach(function (event) {
      if (event.getMyStatus() === CalendarApp.GuestStatus.NO) return;
      found.push(describe(event, name, color));
    });
  });
  found.sort(function (a, b) { return a.start - b.start; });
  return found.slice(0, MOST_EVENTS);
}

function describe(event, calendar, color) {
  var allDay = event.isAllDayEvent();
  return {
    title: event.getTitle() || "Busy",
    start: allDay ? midnight(event.getAllDayStartDate()) : event.getStartTime().getTime(),
    end: allDay ? midnight(event.getAllDayEndDate()) : event.getEndTime().getTime(),
    allDay: allDay,
    location: event.getLocation() || null,
    calendar: calendar,
    color: readColor(EVENT_COLORS[event.getColor()] || color)
  };
}

/** The dashboard counts all-day events from midnight UTC. Google gives them in this project's time zone. */
function midnight(date) {
  var text = Utilities.formatDate(date, Session.getScriptTimeZone(), "yyyy-MM-dd");
  return new Date(text + "T00:00:00Z").getTime();
}

function readColor(text) {
  return /^#[0-9a-f]{6}$/i.test(text) ? parseInt(text.slice(1), 16) : null;
}

/** Colours chosen for a single event, by Google's number for them. */
var EVENT_COLORS = {
  "1": "#A4BDFC", "2": "#7AE7BF", "3": "#DBADFF", "4": "#FF887C", "5": "#FBD75B", "6": "#FFB878",
  "7": "#46D6DB", "8": "#E1E1E1", "9": "#5484ED", "10": "#51B749", "11": "#DC2127"
};
