// Clinic Appointment System — Week 2, complete (Day 7)
// Plain HTML/CSS/JS. Appointments are stored in the browser (localStorage).
// Patients are derived from appointments: same name + phone = one patient.
// Day 3 adds: search + filter appointments, and editing an appointment.
// Day 4 adds: tomorrow's reminders view (with copyable messages) and
// printing today's schedule (print-only section, @media print).
// Day 5 adds: shared validation for booking + editing (name/phone/date/slot),
// past time slots disabled for today, per-field error marking with live
// re-check, success messages, and a fix to the patient sort (it compared
// time strings, so "10:30 AM" sorted before "9:30 AM").
// Day 6 adds: demo data — one click loads sample appointments (today,
// tomorrow, a repeat patient, a past visit) so every feature can be tried
// at once; clearing it removes only the demo appointments, never real ones.
// Day 7 (final test) fixes: the edit form's time-slot list was never filled
// when an edit opened, so saving an edit always failed; an appointment can
// now be edited without moving it even if its date/time has already passed;
// booking a time that has already passed today is rejected in validation
// too (not just greyed out); and loading demo data no longer double-books
// a slot a real appointment already holds.

var DOCTORS = ["Dr. Ayesha Khan — General Physician", "Dr. Bilal Ahmed — Dentist", "Dr. Sara Malik — Pediatrician"];
var SERVICES = ["General Consultation (30 min)", "Follow-up Visit (15 min)", "Dental Checkup (30 min)", "Vaccination (15 min)", "Lab Test Referral (15 min)"];
var SLOT_START = 9 * 60;   // 9:00 AM
var SLOT_END = 17 * 60;    // 5:00 PM
var SLOT_STEP = 30;        // minutes

var STORE_KEY = "clinicAppointments.v1";
var CLINIC_KEY = "clinicDetails.v1";

// The appointment currently being edited (its id), or null when no edit is open.
var editingId = null;

function $(id) { return document.getElementById(id); }
function todayISO() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function tomorrowISO() {
  var d = new Date();
  d.setDate(d.getDate() + 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function fmtTime(mins) {
  var h = Math.floor(mins / 60), m = mins % 60;
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ":" + String(m).padStart(2, "0") + " " + ampm;
}
// "9:30 AM" -> 570. String comparison would put "10:30 AM" before "9:30 AM",
// so time order needs real minutes.
function timeToMins(t) {
  var m = /(\d+):(\d+)\s*(AM|PM)/i.exec(t || "");
  if (!m) return 0;
  var h = parseInt(m[1], 10) % 12 + (m[3].toUpperCase() === "PM" ? 12 : 0);
  return h * 60 + parseInt(m[2], 10);
}
function byDateTime(a, b) {
  return a.date === b.date ? timeToMins(a.time) - timeToMins(b.time) : a.date.localeCompare(b.date);
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function loadAppointments() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch (e) { return []; }
}
function saveAppointments(list) { localStorage.setItem(STORE_KEY, JSON.stringify(list)); }

function loadClinic() {
  try { return JSON.parse(localStorage.getItem(CLINIC_KEY)) || {}; } catch (e) { return {}; }
}
function saveClinic() {
  localStorage.setItem(CLINIC_KEY, JSON.stringify({
    name: $("clinicName").value.trim(),
    phone: $("clinicPhone").value.trim(),
    hours: $("clinicHours").value.trim()
  }));
}

function fillSelect(el, items) {
  el.innerHTML = items.map(function (it) { return "<option>" + esc(it) + "</option>"; }).join("");
}
function fillSlots() {
  var opts = [];
  for (var t = SLOT_START; t < SLOT_END; t += SLOT_STEP) opts.push(fmtTime(t));
  fillSelect($("slotSelect"), opts);
}

// Slots already taken on a date. excludeId lets the appointment being edited
// keep its own slot while it is moved to another date/time.
function bookedSlots(date, excludeId) {
  var taken = {};
  loadAppointments().forEach(function (a) {
    if (a.date === date && a.id !== excludeId) taken[a.time] = true;
  });
  return taken;
}

function refreshSlots() {
  var date = $("apptDate").value;
  var taken = date ? bookedSlots(date) : {};
  var now = new Date();
  var opts = [];
  for (var t = SLOT_START; t < SLOT_END; t += SLOT_STEP) {
    var label = fmtTime(t);
    var why = slotUnavailable(date, t, taken[label], now);
    opts.push("<option value=\"" + label + "\"" + (why ? " disabled" : "") + ">" + label + (why ? " — " + why : "") + "</option>");
  }
  $("slotSelect").innerHTML = opts.join("");
}

// ---- Validation (Day 5) ----
// One shared check for booking and editing, so both forms reject the same
// bad input in the same words. Returns the first problem, or null if valid.
function validatePatient(name) {
  if (!name) return "Please enter the patient name.";
  if (name.length < 2) return "Patient name looks too short.";
  if (!/[A-Za-z]/.test(name)) return "Patient name should contain letters, not just numbers.";
  return null;
}
function validatePhone(phone) {
  if (!phone) return null; // phone is optional
  if (/[^0-9+\s\-()]/.test(phone)) return "Phone can only contain digits, spaces, +, - and ( ).";
  var digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return "Phone number looks too short — enter at least 7 digits.";
  if (digits.length > 15) return "Phone number looks too long — at most 15 digits.";
  return null;
}
function validateBooking(patient, phone, date, time, excludeId) {
  var e = validatePatient(patient) || validatePhone(phone);
  if (e) return e;
  if (!date) return "Please pick a date.";
  if (!time) return "Please pick a free time slot.";
  // Editing an appointment without moving it stays allowed even after its
  // date/time has passed (e.g. fixing a name on a past visit).
  var own = excludeId == null ? null :
    loadAppointments().filter(function (a) { return a.id === excludeId; })[0];
  var keepingOwnSlot = !!own && own.date === date && own.time === time;
  if (!keepingOwnSlot && date < todayISO()) return "Date cannot be in the past.";
  var now = new Date();
  if (!keepingOwnSlot && date === todayISO() &&
      timeToMins(time) <= now.getHours() * 60 + now.getMinutes()) {
    return "That time has already passed today — pick a later slot.";
  }
  if (bookedSlots(date, excludeId)[time]) return "That slot is already booked — pick another.";
  return null;
}

// Why a slot can't be picked: "booked", "passed" (earlier today), or null.
function slotUnavailable(date, mins, taken, now) {
  if (taken) return "booked";
  if (date === todayISO() && mins <= now.getHours() * 60 + now.getMinutes()) return "passed";
  return null;
}

// Red border on the field that failed validation; cleared as the user fixes it.
function markInvalid(id, bad) { $(id).classList.toggle("field-error", !!bad); }
function clearFieldErrorOnInput(ids, errEl) {
  ids.forEach(function (id) {
    $(id).addEventListener("input", function () {
      markInvalid(id, false);
      $(errEl).textContent = "";
    });
  });
}

function renderLists() {
  var all = loadAppointments().slice().sort(byDateTime);
  var today = todayISO();
  var todays = all.filter(function (a) { return a.date === today; });
  var upcoming = all.filter(function (a) { return a.date > today; });

  $("todayBadge").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("todayCount").textContent = todays.length ? "(" + todays.length + ")" : "";
  $("todayEmpty").style.display = todays.length ? "none" : "";
  $("upcomingEmpty").style.display = upcoming.length ? "none" : "";

  $("todayList").innerHTML = todays.map(apptRow).join("");
  $("upcomingList").innerHTML = upcoming.map(apptRow).join("");
  renderPatients();
  renderSearch();
  renderReminders();
  renderPrintSchedule();
}

// ---- Tomorrow's reminders (Day 4) ----
// One reminder line per appointment booked for tomorrow, so the clinic can
// call or message each patient the day before.
function reminderText(a) {
  var clinic = loadClinic();
  var name = clinic.name || "the clinic";
  return "Reminder: Hi " + a.patient + ", this is " + name + " — your appointment is tomorrow (" +
    a.date + ") at " + a.time + " with " + a.doctor + " (" + a.service + ")." +
    (a.phone ? " Reply to confirm." : "");
}

function renderReminders() {
  var tomorrow = tomorrowISO();
  var list = loadAppointments().filter(function (a) { return a.date === tomorrow; })
    .sort(function (a, b) { return timeToMins(a.time) - timeToMins(b.time); });
  $("reminderDate").textContent = new Date(tomorrow + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("reminderCount").textContent = list.length ? "(" + list.length + ")" : "";
  $("reminderEmpty").style.display = list.length ? "none" : "";
  $("copyRemindersBtn").classList.toggle("hidden", !list.length);
  $("reminderList").innerHTML = list.map(function (a) {
    return "<li><span class=\"appt-time\">" + esc(a.time) + "</span>" +
      "<span class=\"appt-info\"><b>" + esc(a.patient) + "</b>" +
      "<span>" + esc(a.doctor) + " · " + esc(a.service) + (a.phone ? " · " + esc(a.phone) : "") + "</span></span>" +
      "<span class=\"appt-actions\"><button class=\"btn-edit\" onclick=\"copyOneReminder(" + a.id + ")\">Copy</button></span></li>";
  }).join("");
}

function copyText(text, doneMsg) {
  var status = $("copyStatus");
  function done() { status.textContent = doneMsg; }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
  } else {
    fallbackCopy(text);
    done();
  }
}
// Fallback for browsers without the async clipboard API.
function fallbackCopy(text) {
  var ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (e) {}
  document.body.removeChild(ta);
}

function copyOneReminder(id) {
  var a = loadAppointments().filter(function (x) { return x.id === id; })[0];
  if (!a) return;
  copyText(reminderText(a), "Reminder copied — paste it into WhatsApp or SMS.");
}

function copyReminders() {
  var tomorrow = tomorrowISO();
  var list = loadAppointments().filter(function (a) { return a.date === tomorrow; })
    .sort(function (a, b) { return timeToMins(a.time) - timeToMins(b.time); });
  if (!list.length) return;
  copyText(list.map(reminderText).join("\n\n"), list.length + " reminder" + (list.length === 1 ? "" : "s") + " copied — paste them into WhatsApp or SMS.");
}

// ---- Print today's schedule (Day 4) ----
// Fills the print-only section (#printSchedule, hidden on screen) with
// today's appointments in time order, then opens the print dialog.
function renderPrintSchedule() {
  var clinic = loadClinic();
  var today = todayISO();
  var list = loadAppointments().filter(function (a) { return a.date === today; })
    .sort(function (a, b) { return timeToMins(a.time) - timeToMins(b.time); });
  $("printClinicName").textContent = clinic.name || "Clinic";
  $("printClinicMeta").textContent = [clinic.phone, clinic.hours].filter(Boolean).join(" · ");
  $("printDateHeading").textContent = "Schedule for " + new Date(today + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("printRows").innerHTML = list.map(function (a) {
    return "<tr><td>" + esc(a.time) + "</td><td>" + esc(a.patient) + "</td><td>" + esc(a.phone || "—") + "</td><td>" + esc(a.doctor) + "</td><td>" + esc(a.service) + "</td></tr>";
  }).join("");
  $("printEmpty").textContent = list.length ? "" : "No appointments booked for today.";
}

function printToday() {
  renderPrintSchedule();
  window.print();
}

// ---- Demo data (Day 6) ----
// Sample appointments relative to today, so the demo always works no
// matter when it is loaded: today, tomorrow, a repeat patient (Ahmed Raza
// appears 3 times, once in the past) and a past visit. Each demo
// appointment is tagged demo: true, so "Clear demo data" can remove only
// these and never touch appointments the user booked themselves.
var DEMO_CLINIC = { name: "City Care Clinic", phone: "+92 21 34567890", hours: "Mon–Sat, 9:00 AM – 5:00 PM" };
var DEMO_DOCTORS = [DOCTORS[0], DOCTORS[1], DOCTORS[2]];

function isoPlus(days) {
  var d = new Date();
  d.setDate(d.getDate() + days);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function demoAppointments() {
  // [days from today, time, patient, phone, doctor index, service index]
  var rows = [
    [-3, "10:00 AM", "Ahmed Raza",  "0300 1112233", 0, 0],
    [-1, "11:30 AM", "Omar Farooq", "0321 4455667", 1, 2],
    [0, "9:30 AM",   "Ahmed Raza",  "0300 1112233", 0, 1],
    [0, "11:00 AM",  "Fatima Noor", "0333 7788990", 2, 3],
    [0, "2:30 PM",   "Usman Tariq", "0301 2233445", 0, 0],
    [1, "9:00 AM",   "Ahmed Raza",  "0300 1112233", 2, 1],
    [1, "10:30 AM",  "Ayesha Siddiqui", "0345 6677889", 0, 0],
    [1, "3:00 PM",   "Bilal Hussain", "0312 9900112", 1, 2],
    [2, "10:00 AM",  "Fatima Noor", "0333 7788990", 1, 2],
    [2, "1:00 PM",   "Zainab Ali",  "0308 3344556", 0, 4]
  ];
  var base = Date.now();
  return rows.map(function (r, i) {
    return {
      id: base + i,
      date: isoPlus(r[0]), time: r[1], patient: r[2], phone: r[3],
      doctor: DEMO_DOCTORS[r[4]], service: SERVICES[r[5]],
      demo: true
    };
  });
}

function loadDemoData() {
  var list = loadAppointments().filter(function (a) { return !a.demo; });
  // Skip sample appointments whose slot a real booking already holds, so
  // loading the demo can never double-book the clinic.
  var held = {};
  list.forEach(function (a) { held[a.date + "|" + a.time] = true; });
  var allDemo = demoAppointments();
  var demo = allDemo.filter(function (a) { return !held[a.date + "|" + a.time]; });
  var skipped = allDemo.length - demo.length;
  saveAppointments(list.concat(demo));
  // Fill in the sample clinic details only if the user hasn't set their own.
  var clinic = loadClinic();
  if (!clinic.name && !clinic.phone && !clinic.hours) {
    localStorage.setItem(CLINIC_KEY, JSON.stringify(DEMO_CLINIC));
    $("clinicName").value = DEMO_CLINIC.name;
    $("clinicPhone").value = DEMO_CLINIC.phone;
    $("clinicHours").value = DEMO_CLINIC.hours;
  }
  $("demoStatus").textContent = "Demo data loaded: " + demo.length + " sample appointments" +
    (skipped ? " (" + skipped + " skipped — those slots already have real bookings)" : "") +
    " — try search, reminders and print. Loading again replaces them.";
  refreshSlots();
  renderLists();
}

function clearDemoData() {
  var before = loadAppointments();
  var kept = before.filter(function (a) { return !a.demo; });
  var removed = before.length - kept.length;
  saveAppointments(kept);
  $("demoStatus").textContent = removed
    ? "Demo data cleared (" + removed + " appointments removed). Your own bookings were kept."
    : "No demo data to clear.";
  refreshSlots();
  renderLists();
}

// ---- Search + filter (Day 3) ----
// Matches patient name or phone (case-insensitive, partial), plus an
// optional doctor filter and a when-filter (today / upcoming / past).
function searchMatches(a, q, doctor, when) {
  var today = todayISO();
  if (q) {
    var hay = ((a.patient || "") + " " + (a.phone || "")).toLowerCase();
    if (hay.indexOf(q) === -1) return false;
  }
  if (doctor && doctor !== "all" && a.doctor !== doctor) return false;
  if (when === "today" && a.date !== today) return false;
  if (when === "upcoming" && a.date <= today) return false;
  if (when === "past" && a.date >= today) return false;
  return true;
}

function renderSearch() {
  var q = $("searchInput").value.trim().toLowerCase();
  var doctor = $("filterDoctor").value;
  var when = $("filterDate").value;
  var filtering = q !== "" || doctor !== "all" || when !== "all";
  var all = loadAppointments().slice().sort(byDateTime);
  var hits = filtering ? all.filter(function (a) { return searchMatches(a, q, doctor, when); }) : [];
  $("searchCount").textContent = filtering
    ? (hits.length ? hits.length + (hits.length === 1 ? " appointment found" : " appointments found") : "No appointments match — try a different name, phone or filter.")
    : "Type a name or phone, or pick a doctor or date, to search all appointments.";
  $("searchList").innerHTML = hits.map(apptRow).join("");
}

// ---- Edit an appointment (Day 3) ----
function refreshEditSlots() {
  var date = $("editDate").value;
  var taken = date ? bookedSlots(date, editingId) : {};
  var own = editingId == null ? null :
    loadAppointments().filter(function (a) { return a.id === editingId; })[0];
  var now = new Date();
  var opts = [];
  for (var t = SLOT_START; t < SLOT_END; t += SLOT_STEP) {
    var label = fmtTime(t);
    var why = slotUnavailable(date, t, taken[label], now);
    // The appointment's own current slot stays selectable, even if passed.
    if (own && own.date === date && own.time === label) why = null;
    opts.push("<option value=\"" + label + "\"" + (why ? " disabled" : "") + ">" + label + (why ? " — " + why : "") + "</option>");
  }
  $("editSlot").innerHTML = opts.join("");
}

function startEdit(id) {
  var a = loadAppointments().filter(function (x) { return x.id === id; })[0];
  if (!a) return;
  editingId = id;
  $("editSummary").textContent = "— " + a.patient + ", " + a.date + " " + a.time;
  $("editPatient").value = a.patient;
  $("editPhone").value = a.phone || "";
  $("editDoctor").value = a.doctor;
  $("editService").value = a.service;
  $("editDate").value = a.date;
  $("editError").textContent = "";
  $("editSuccess").textContent = "";
  markInvalid("editPatient", false);
  markInvalid("editPhone", false);
  markInvalid("editDate", false);
  markInvalid("editSlot", false);
  refreshEditSlots();
  $("editSlot").value = a.time;
  $("editCard").classList.remove("hidden");
  $("editCard").scrollIntoView({ behavior: "smooth", block: "start" });
  $("editPatient").focus();
}

function cancelEdit() {
  editingId = null;
  $("editError").textContent = "";
  $("editCard").classList.add("hidden");
}

function saveEdit() {
  var err = $("editError");
  err.textContent = "";
  var patient = $("editPatient").value.trim();
  var phone = $("editPhone").value.trim();
  var date = $("editDate").value;
  var time = $("editSlot").value;

  if (editingId == null) { err.textContent = "No appointment is being edited."; return; }
  var problem = validateBooking(patient, phone, date, time, editingId);
  if (problem) {
    err.textContent = problem;
    markInvalid("editPatient", !!validatePatient(patient));
    markInvalid("editPhone", !!validatePhone(phone));
    markInvalid("editDate", !date || date < todayISO());
    markInvalid("editSlot", !time || bookedSlots(date, editingId)[time]);
    return;
  }

  var list = loadAppointments();
  var a = list.filter(function (x) { return x.id === editingId; })[0];
  if (!a) { err.textContent = "That appointment no longer exists."; return; }
  a.patient = patient;
  a.phone = phone;
  a.doctor = $("editDoctor").value;
  a.service = $("editService").value;
  a.date = date;
  a.time = time;
  saveAppointments(list);
  $("editSuccess").textContent = "Updated: " + patient + " — " + date + " " + time + ".";
  refreshSlots();
  renderLists();
  // Let the user see the confirmation, then close the edit card.
  var id = editingId;
  setTimeout(function () { if (editingId === id) cancelEdit(); }, 1200);
}

// ---- Patients (Day 2) ----
// A patient is identified by name + phone (both normalised), so repeat
// bookings for the same person group into one record with full history.
var currentPatients = [];
var expandedPatientKey = null;

function patientKey(a) {
  var phone = String(a.phone || "").replace(/[\s\-()]/g, "");
  return a.patient.trim().toLowerCase() + "|" + phone;
}

function buildPatients() {
  var map = {};
  loadAppointments().forEach(function (a) {
    var k = patientKey(a);
    if (!map[k]) map[k] = { key: k, name: a.patient, phone: a.phone || "", visits: [] };
    map[k].visits.push(a);
  });
  var list = Object.keys(map).map(function (k) { return map[k]; });
  list.forEach(function (p) {
    p.visits.sort(function (x, y) { return byDateTime(y, x); });
  });
  // Most recently seen patient first. (Day 5 fix: compare with byDateTime,
  // not by joining date + time strings — "10:30 AM" sorts before "9:30 AM"
  // as text, so the wrong patient came first.)
  list.sort(function (x, y) {
    return byDateTime(y.visits[0], x.visits[0]);
  });
  return list;
}

function renderPatients() {
  currentPatients = buildPatients();
  $("patientCount").textContent = currentPatients.length ? "(" + currentPatients.length + ")" : "";
  $("patientsEmpty").style.display = currentPatients.length ? "none" : "";
  $("patientList").innerHTML = currentPatients.map(function (p, i) {
    var last = p.visits[0];
    var initials = p.name.trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
    var visitsLabel = p.visits.length + (p.visits.length === 1 ? " visit" : " visits");
    var repeat = p.visits.length > 1 ? " <span class=\"visit-badge repeat\">Repeat patient</span>" : "";
    var open = expandedPatientKey === p.key;
    var history = "";
    if (open) {
      history = "<div class=\"patient-history\"><h3>Visit history</h3><ul class=\"appt-list\">" +
        p.visits.map(apptRow).join("") + "</ul>" +
        "<button class=\"btn-secondary\" onclick=\"bookAgain(" + i + ")\">Book again for " + esc(p.name) + "</button></div>";
    }
    return "<li><div class=\"patient-row\" onclick=\"togglePatient(" + i + ")\">" +
      "<span class=\"patient-avatar\">" + esc(initials) + "</span>" +
      "<span class=\"patient-meta\"><b>" + esc(p.name) + "</b>" +
      "<span>" + (esc(p.phone) || "No phone") + " · " + visitsLabel + " · last visit " + esc(last.date) + "</span></span>" +
      repeat +
      "<span class=\"patient-chevron\">" + (open ? "▾" : "▸") + "</span></div>" +
      history + "</li>";
  }).join("");
}

function togglePatient(i) {
  var p = currentPatients[i];
  if (!p) return;
  expandedPatientKey = expandedPatientKey === p.key ? null : p.key;
  renderPatients();
}

function bookAgain(i) {
  var p = currentPatients[i];
  if (!p) return;
  $("patientName").value = p.name;
  $("patientPhone").value = p.phone;
  $("apptDate").value = todayISO();
  refreshSlots();
  window.scrollTo({ top: 0, behavior: "smooth" });
  $("patientName").focus();
}

function apptRow(a) {
  return "<li><span class=\"appt-time\">" + esc(a.time) + "</span>" +
    "<span class=\"appt-info\"><b>" + esc(a.patient) + "</b>" +
    "<span>" + esc(a.doctor) + " · " + esc(a.service) + " · " + esc(a.date) + "</span></span>" +
    "<span class=\"appt-actions\"><button class=\"btn-edit\" onclick=\"startEdit(" + a.id + ")\">Edit</button>" +
    "<button class=\"btn-cancel\" onclick=\"cancelAppt(" + a.id + ")\">Cancel</button></span></li>";
}

function cancelAppt(id) {
  if (editingId === id) cancelEdit();
  saveAppointments(loadAppointments().filter(function (a) { return a.id !== id; }));
  refreshSlots();
  renderLists();
}

function bookAppointment() {
  var err = $("bookError");
  err.textContent = "";
  var patient = $("patientName").value.trim();
  var phone = $("patientPhone").value.trim();
  var date = $("apptDate").value;
  var time = $("slotSelect").value;

  var problem = validateBooking(patient, phone, date, time, null);
  if (problem) {
    err.textContent = problem;
    markInvalid("patientName", !!validatePatient(patient));
    markInvalid("patientPhone", !!validatePhone(phone));
    markInvalid("apptDate", !date || date < todayISO());
    markInvalid("slotSelect", !time || bookedSlots(date)[time]);
    return;
  }

  var list = loadAppointments();
  list.push({
    id: Date.now(),
    patient: patient, phone: phone,
    doctor: $("doctorSelect").value, service: $("serviceSelect").value,
    date: date, time: time
  });
  saveAppointments(list);
  $("patientName").value = "";
  $("patientPhone").value = "";
  ["patientName", "patientPhone", "apptDate", "slotSelect"].forEach(function (id) { markInvalid(id, false); });
  $("bookSuccess").textContent = "Booked: " + patient + " — " + date + " " + time + " with " + $("doctorSelect").value + ".";
  refreshSlots();
  renderLists();
}

function init() {
  var clinic = loadClinic();
  $("clinicName").value = clinic.name || "";
  $("clinicPhone").value = clinic.phone || "";
  $("clinicHours").value = clinic.hours || "";
  fillSelect($("doctorSelect"), DOCTORS);
  fillSelect($("serviceSelect"), SERVICES);
  fillSelect($("editDoctor"), DOCTORS);
  fillSelect($("editService"), SERVICES);
  $("filterDoctor").innerHTML = "<option value=\"all\">All doctors</option>" +
    DOCTORS.map(function (d) { return "<option>" + esc(d) + "</option>"; }).join("");
  $("apptDate").value = todayISO();
  $("apptDate").min = todayISO();
  $("editDate").min = todayISO();
  fillSlots();
  refreshSlots();
  $("apptDate").addEventListener("change", refreshSlots);
  $("editDate").addEventListener("change", refreshEditSlots);
  // Day 5: typing in a field clears its red border and the error message,
  // and starting a new booking clears the old success line.
  clearFieldErrorOnInput(["patientName", "patientPhone", "apptDate", "slotSelect"], "bookError");
  clearFieldErrorOnInput(["editPatient", "editPhone", "editDate", "editSlot"], "editError");
  $("patientName").addEventListener("input", function () { $("bookSuccess").textContent = ""; });
  $("bookBtn").addEventListener("click", bookAppointment);
  $("saveEditBtn").addEventListener("click", saveEdit);
  $("cancelEditBtn").addEventListener("click", cancelEdit);
  $("searchInput").addEventListener("input", renderSearch);
  $("filterDoctor").addEventListener("change", renderSearch);
  $("filterDate").addEventListener("change", renderSearch);
  $("printTodayBtn").addEventListener("click", printToday);
  $("copyRemindersBtn").addEventListener("click", copyReminders);
  $("loadDemoBtn").addEventListener("click", loadDemoData);
  $("clearDemoBtn").addEventListener("click", clearDemoData);
  renderLists();
}

document.addEventListener("DOMContentLoaded", init);
