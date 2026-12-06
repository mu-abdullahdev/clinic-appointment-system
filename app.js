// Clinic Appointment System — Week 2, Day 1
// Plain HTML/CSS/JS. Appointments are stored in the browser (localStorage).

var DOCTORS = ["Dr. Ayesha Khan — General Physician", "Dr. Bilal Ahmed — Dentist", "Dr. Sara Malik — Pediatrician"];
var SERVICES = ["General Consultation (30 min)", "Follow-up Visit (15 min)", "Dental Checkup (30 min)", "Vaccination (15 min)", "Lab Test Referral (15 min)"];
var SLOT_START = 9 * 60;   // 9:00 AM
var SLOT_END = 17 * 60;    // 5:00 PM
var SLOT_STEP = 30;        // minutes

var STORE_KEY = "clinicAppointments.v1";
var CLINIC_KEY = "clinicDetails.v1";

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

function bookedSlots(date) {
  var taken = {};
  loadAppointments().forEach(function (a) { if (a.date === date) taken[a.time] = true; });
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
}

function apptRow(a) {
  return "<li><span class=\"appt-time\">" + esc(a.time) + "</span>" +
    "<span class=\"appt-info\"><b>" + esc(a.patient) + "</b>" +
    "<span>" + esc(a.doctor) + " · " + esc(a.service) + " · " + esc(a.date) + "</span></span>" +
    "<button class=\"btn-cancel\" onclick=\"cancelAppt(" + a.id + ")\">Cancel</button></li>";
}

function cancelAppt(id) {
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
  $("apptDate").value = todayISO();
  $("apptDate").min = todayISO();
  fillSlots();
  refreshSlots();
  $("apptDate").addEventListener("change", refreshSlots);
  $("bookBtn").addEventListener("click", bookAppointment);
  renderLists();
}

document.addEventListener("DOMContentLoaded", init);
