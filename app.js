// Clinic Appointment System — Week 2, Day 3
// Plain HTML/CSS/JS. Appointments are stored in the browser (localStorage).
// Patients are derived from appointments: same name + phone = one patient.
// Day 3 adds: search + filter appointments, and editing an appointment.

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
function fmtTime(mins) {
  var h = Math.floor(mins / 60), m = mins % 60;
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ":" + String(m).padStart(2, "0") + " " + ampm;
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
  var opts = [];
  for (var t = SLOT_START; t < SLOT_END; t += SLOT_STEP) {
    var label = fmtTime(t);
    opts.push("<option value=\"" + label + "\"" + (taken[label] ? " disabled" : "") + ">" + label + (taken[label] ? " — booked" : "") + "</option>");
  }
  $("slotSelect").innerHTML = opts.join("");
}

function renderLists() {
  var all = loadAppointments().slice().sort(function (a, b) {
    return (a.date + a.time).localeCompare(b.date + b.time);
  });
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
  var all = loadAppointments().slice().sort(function (a, b) {
    return (a.date + a.time).localeCompare(b.date + b.time);
  });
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
  var opts = [];
  for (var t = SLOT_START; t < SLOT_END; t += SLOT_STEP) {
    var label = fmtTime(t);
    opts.push("<option value=\"" + label + "\"" + (taken[label] ? " disabled" : "") + ">" + label + (taken[label] ? " — booked" : "") + "</option>");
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
  if (!patient) { err.textContent = "Please enter the patient name."; return; }
  if (!date) { err.textContent = "Please pick a date."; return; }
  if (date < todayISO()) { err.textContent = "Date cannot be in the past."; return; }
  if (!time) { err.textContent = "Please pick a free time slot."; return; }
  if (bookedSlots(date, editingId)[time]) { err.textContent = "That slot is already booked — pick another."; return; }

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
  cancelEdit();
  refreshSlots();
  renderLists();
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
    p.visits.sort(function (x, y) { return (y.date + y.time).localeCompare(x.date + x.time); });
  });
  // Most recently seen patient first.
  list.sort(function (x, y) {
    return (y.visits[0].date + y.visits[0].time).localeCompare(x.visits[0].date + x.visits[0].time);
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

  if (!patient) { err.textContent = "Please enter the patient name."; return; }
  if (!date) { err.textContent = "Please pick a date."; return; }
  if (date < todayISO()) { err.textContent = "Date cannot be in the past."; return; }
  if (!time) { err.textContent = "Please pick a free time slot."; return; }
  if (bookedSlots(date)[time]) { err.textContent = "That slot is already booked — pick another."; return; }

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
  $("bookBtn").addEventListener("click", bookAppointment);
  $("saveEditBtn").addEventListener("click", saveEdit);
  $("cancelEditBtn").addEventListener("click", cancelEdit);
  $("searchInput").addEventListener("input", renderSearch);
  $("filterDoctor").addEventListener("change", renderSearch);
  $("filterDate").addEventListener("change", renderSearch);
  renderLists();
}

document.addEventListener("DOMContentLoaded", init);
