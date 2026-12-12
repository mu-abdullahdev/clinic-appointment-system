# Clinic Appointment System

A simple appointment booking system for small clinics — book time slots, manage patients, and see the day's schedule at a glance. Open `index.html` in any browser and it just works: no build step, no install, no account.

**Week 2 — complete ✅** of [One new project every week on GitHub](https://github.com/mu-abdullahdev) — small, real, professional projects, one every week.

## Try the demo

Click **Load demo data** and the app fills itself with 10 sample appointments so every feature can be tried at once:

- 3 appointments **today**, 3 **tomorrow** (so the reminders view and the printout have something to show), 2 in two days, and 2 in the past
- A **repeat patient** (Ahmed Raza, 3 visits) so the Patients section shows a visit history and a "Repeat patient" badge
- The sample clinic details (City Care Clinic) are filled in only if you haven't set your own

Click **Clear demo data** any time to remove just the sample appointments — your own bookings are never touched. Loading the demo again replaces the old sample appointments instead of duplicating them.

## What it does

- **Clinic details** — name, phone and opening hours, saved in the browser
- **Book appointments** — patient name + phone, doctor, service, date and a 30-minute time slot (9:00 AM – 5:00 PM)
- **No double bookings** — taken slots are greyed out and can't be picked again
- **Today's schedule** — all of today's appointments in time order, with cancel
- **Upcoming appointments** — everything booked for future dates
- **Patient list** — repeat patients grouped by name + phone, with visit count, last visit and a full per-patient visit history; one click re-books the same patient
- **Search + filter** — find any appointment by patient name or phone, filter by doctor, or by today / upcoming / past
- **Edit appointments** — change the patient, doctor, service, date or time of any booking; the slot it already holds stays free for it, and double-booking is still blocked
- **Tomorrow's reminders** — tomorrow's appointments in time order, with a copyable reminder message per patient (or all at once) to paste into WhatsApp or SMS
- **Print today's schedule** — one click prints a clean A4 list of today's appointments (time, patient, phone, doctor, service) with the clinic name on top; nothing else on the page is printed
- **Validation** — booking and editing share one check: patient name needs letters and at least 2 characters, phone (optional) must be 7–15 digits, date can't be in the past, and time slots already passed today are greyed out; the field that failed is marked red and the error clears as you fix it, and a green line confirms each booking or edit
- **Mobile friendly** — single-column layout, appointment rows stack with full-width Edit/Cancel buttons, patient history loses its indent, print/copy buttons stretch full width, and all tap targets are at least 44px
- **Saved locally** — appointments and clinic details persist in the browser (localStorage), no server or account needed

## How to use

1. Open `index.html` in any browser — no build step, no install.
2. Fill in your clinic name, phone and hours (saved automatically), or click **Load demo data** to try it with sample data first.
3. Book an appointment: patient name, doctor, service, date, time slot → **Book appointment**.
4. Open the **Patients** section to see every patient, their visit history and repeat-visit badge — click a patient to expand their history, or **Book again** to pre-fill a new appointment for them.
5. Use **Find appointments** to search by name or phone, or filter by doctor and date. Click **Edit** on any appointment to change its details, or **Cancel** to remove it.
6. Check **Tomorrow's reminders** each evening — copy a patient's reminder message (or all of them) and paste it into WhatsApp or SMS.
7. Click **Print today's schedule** for a clean A4 printout of the day's appointments to keep at the reception desk.

## Project structure

```
clinic-appointment-system/
├── index.html   — all sections: clinic, booking, search, edit, today, reminders, upcoming, patients
├── styles.css   — teal + amber theme, mobile breakpoints, print-only schedule styles
├── app.js       — booking, patients, search, edit, reminders, print, validation, demo data
└── README.md    — this file
```

## Tech

Plain HTML / CSS / JS. Data lives in `localStorage`, so it works fully offline.

## Week plan

- **Day 1** — Setup + README, clinic details, booking form, today's + upcoming lists, no double bookings ✅
- **Day 2** — Patient list (repeat patients, history per patient) ✅
- **Day 3** — Search + filter appointments, edit an appointment ✅
- **Day 4** — Reminders view (tomorrow's appointments), print the day's schedule ✅
- **Day 5** — UI polish, mobile responsive, validation ✅
- **Day 6** — Demo data, final README ✅
- **Day 7** — Final test, fix bugs, mark complete ✅

Final test fixes: the edit form's time-slot list is now filled when an edit opens (saving an edit previously always failed), an appointment can be edited without moving it even after its date/time has passed, booking a time that has already passed today is rejected in validation as well as greyed out, and loading demo data skips sample appointments whose slot a real booking already holds instead of double-booking it.
