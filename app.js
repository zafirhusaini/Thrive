"use strict";

const screen = document.querySelector("#screen");
const dialog = document.querySelector("#dialog");
const status = document.querySelector("#status");
const sections = { home: ["Home", "⌂"], wellness: ["Wellness", "♡"], mind: ["Mind", "☼"], care: ["Care", "✚"], circle: ["Circle", "◎"] };
const moods = { Great: "😄", Good: "🙂", Okay: "😐", Low: "😔", Stressed: "😟" };
const sharing = { daily: "Daily wellness", vitals: "Heart rate and blood pressure", reminders: "Medication reminders", appointments: "Appointments" };
const providers = [
  { name: "Dr. Aisha Rahman", initials: "AR", specialty: "General practitioner", description: "General health questions and routine check-ins.", times: ["09:00", "10:30", "14:00"] },
  { name: "Dr. Daniel Lim", initials: "DL", specialty: "Counselling psychologist", description: "Support with stress and everyday emotional wellbeing.", times: ["11:00", "13:30", "16:00"] }
];
const day = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const dateLabel = date => new Date(date + "T12:00").toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
const timeLabel = time => new Date("2000-01-01T" + time).toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" });
const e = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const initial = {
  logs: [
    { kind: "water", value: "1000", date: day() },
    { kind: "sleep", value: "7.5", date: day() },
    { kind: "activity", value: "25", note: "Walking", date: day() },
    { kind: "pulse", value: "72", date: day(-1) },
    { kind: "pressure", value: "118", note: "76", date: day(-1) }
  ],
  reminders: [{ name: "Sample medication", time: "19:00" }],
  moods: [{ mood: "Good", date: day(-1) }, { mood: "Okay", date: day(-2) }],
  journal: [{ id: "sample", date: day(-1), text: "I went for a walk after class and felt more relaxed." }],
  appointments: [
    { id: "upcoming", provider: 0, date: day(3), time: "10:30" },
    { id: "past", provider: 0, date: day(-7), time: "09:00" }
  ],
  family: [{ id: "mum", name: "Nadia", relationship: "Mother", access: ["daily", "appointments"] }]
};
let state = initial;
try { state = JSON.parse(localStorage.getItem("thrive-demo-v1")) ?? initial; } catch {}
let page;
let toastTimer;
let breathingTimer;
let opener;

const metricTypes = {
  water: { label: "Water", action: "Log water", icon: "♧", fields: [["value", "Water (mL)", "number", 'min="1" max="5000"']] },
  sleep: { label: "Sleep", action: "Log sleep", icon: "☾", fields: [["value", "Sleep (hours)", "number", 'min="0" max="24" step=".1"']] },
  activity: { label: "Activity", action: "Log activity", icon: "↗", fields: [["note", "Activity name", "text", 'maxlength="60"'], ["value", "Duration (minutes)", "number", 'min="1" max="1440"']] },
  pulse: { label: "Heart rate", action: "Record heart rate", icon: "♡", fields: [["value", "Heart rate (bpm)", "number", 'min="1" max="400"']] },
  pressure: { label: "Blood pressure", action: "Record blood pressure", icon: "≋", fields: [["value", "Systolic (mmHg)", "number", 'min="1" max="400"'], ["note", "Diastolic (mmHg)", "number", 'min="1" max="400"']] }
};

const icon = symbol => `<span class="icon" aria-hidden="true">${symbol}</span>`;
const button = (label, action, variant = "") => `<button type="button" class="btn ${variant}" data-action="${action}">${label}</button>`;
const link = (label, route) => `<a class="btn secondary" href="#${route}">${label}</a>`;
const intro = (title, text) => `<div class="intro"><h1>${title}</h1><p>${text}</p></div>`;
const section = (title, body) => `<section><h2>${title}</h2><div class="stack">${body}</div></section>`;
const actions = (...buttons) => `<div class="actions">${buttons.join("")}</div>`;
const card = (title, description, footer = "", className = "") => `<article class="card ${className}"><h3>${title}</h3><p>${description}</p>${footer}</article>`;
const field = (name, label, type, attributes = "", value = "") =>
  `<label>${label}<input name="${name}" type="${type}" value="${e(value)}" required ${attributes}></label>`;
const empty = message => `<p class="notice">${message}</p>`;

function todayTotal(kind) {
  return state.logs.filter(log => log.kind === kind && log.date === day()).reduce((total, log) => total + Number(log.value), 0);
}

function recent(kind) {
  return state.logs.find(log => log.kind === kind);
}

function logLabel(log) {
  const units = { water: "mL", sleep: "hr", activity: "min", pulse: "bpm", pressure: "mmHg" };
  const value = log.kind === "pressure" ? log.value + "/" + log.note : log.value;
  return e(value) + " " + units[log.kind] + (log.kind === "activity" ? " · " + e(log.note) : "");
}

function metrics(interactive = false) {
  const kinds = interactive ? Object.keys(metricTypes) : ["water", "sleep", "activity"];
  return `<div class="grid">${kinds.map(kind => {
    const item = metricTypes[kind];
    const values = { water: todayTotal("water") + " mL", sleep: todayTotal("sleep") + " hr", activity: todayTotal("activity") + " min" };
    const value = values[kind] ?? (recent(kind) ? logLabel(recent(kind)) : "No entries");
    return `<article class="card metric">${icon(item.icon)}<h3>${item.label}</h3><p class="value">${value}</p>
      ${kind === "water" ? `<p>of 2,000 mL today</p><progress value="${Math.min(todayTotal("water"), 2000)}" max="2000" aria-label="Water goal"></progress>` : ""}
      ${interactive ? actions(button(item.action, "log:" + kind, "secondary")) : ""}</article>`;
  }).join("")}</div>`;
}

function appointmentLabel(item) {
  return dateLabel(item.date) + " · " + timeLabel(item.time);
}

function upcoming() {
  const now = new Date();
  return state.appointments.filter(item => new Date(item.date + "T" + item.time) >= now)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

function home() {
  const next = upcoming()[0];
  const reminder = [...state.reminders].sort((a, b) => a.time.localeCompare(b.time))[0];
  return `<section class="hero"><p class="kicker">${dateLabel(day())}</p><h1>Hi, Alya!</h1>
    <p>Take a moment for yourself today. Small steps add up.</p>${button("Check in with your mood", "mood")}</section>
    <section><h2>Today at a glance</h2>${metrics()}</section>
    ${section("Coming up", card("Medication reminder", reminder ? e(reminder.name) + " · " + timeLabel(reminder.time) : "No sample reminders yet.", actions(link("View wellness", "wellness"))) +
      card("Next consultation", next ? e(providers[next.provider].name) + " · " + appointmentLabel(next) : "No upcoming sample appointments.", actions(link("View appointments", "care"))))}
    <section><h2>Explore Thrive</h2><div class="grid">${Object.entries(sections).slice(1).map(([key, [label, symbol]]) =>
      `<a class="card tile" href="#${key}">${icon(symbol)}${label}</a>`).join("")}</div></section>`;
}

function wellness() {
  return intro("Wellness", "Track your daily habits and keep your health records together.") +
    `<section><h2>Health tracking</h2>${metrics(true)}</section>` +
    section("Medication reminders", state.reminders.map(item => card(e(item.name), timeLabel(item.time) + " · Daily")).join("") +
      empty("Demo reminders are displayed here without sending notifications.") + button("Add reminder", "reminder")) +
    section("Health history", state.logs.map(item => card(metricTypes[item.kind].label, logLabel(item) + " · " + dateLabel(item.date))).join(""));
}

function mind() {
  const current = state.moods.find(item => item.date === day());
  const history = state.moods.filter(item => item.date !== day());
  return intro("Mind", "Check in with yourself and make space for how you feel.") +
    section("Daily mood", card("How are you feeling?", current ? "Today: " + moods[current.mood] + " " + current.mood : "Choose a word that feels right today.",
      actions(button(current ? "Change today’s mood" : "Record mood", "mood")), "lavender") +
      history.map(item => card(moods[item.mood] + " " + item.mood, dateLabel(item.date))).join("")) +
    section("Personal journal", button("Write an entry", "journal:new") + state.journal.map(item =>
      card(dateLabel(item.date), `<span class="journal">${e(item.text)}</span>`, actions(button("Edit entry", "journal:" + item.id, "secondary")))).join("")) +
    section("Stress management", card("Guided breathing", "Take a short pause and breathe at a comfortable pace.", actions(button("Open breathing exercise", "breathing")), "lavender") +
      card("Relaxation tips", "Drop your shoulders, stretch gently, or take a short break from your screen."));
}

function appointmentCards(items, past = false) {
  return items.map(item => card(providers[item.provider].name, appointmentLabel(item) + " · Virtual consultation",
    actions(button(past ? "View past appointment" : "View appointment", "appointment:" + item.id, "secondary")))).join("");
}

function care() {
  const next = upcoming();
  const past = state.appointments.filter(item => !next.includes(item)).sort((a, b) => b.date.localeCompare(a.date));
  return intro("Care", "Explore fictional providers and practise booking a virtual consultation.") +
    section("Find a provider", providers.map((provider, index) => card(provider.name, provider.specialty + " · " + provider.description +
      "<br>Sample times: " + provider.times.map(timeLabel).join(", "), actions(button("View provider", "provider:" + index)))).join("")) +
    section("Upcoming appointments", appointmentCards(next) || empty("No upcoming sample appointments.")) +
    section("Past appointments", appointmentCards(past, true) || empty("No past sample appointments.")) +
    section("Provider view", card("See what a provider can view", "Open a fictional provider’s appointments and authorised sample records.",
      actions(button("Open sample provider view", "provider-view", "secondary"))));
}

function circle() {
  return intro("Care Circle", "Choose what each family member can view. Sharing is simulated.") +
    section("Family members", button("Add family member", "family:new") + (state.family.map(person =>
      card(e(person.name) + " · " + e(person.relationship), person.access.length ? "Can view: " + person.access.map(key => sharing[key]).join(", ") : "No information shared.",
        actions(button("Manage sharing", "family:" + person.id), button("Preview family view", "family-view:" + person.id, "secondary")))).join("") ||
      empty("Add a family member to try sharing.")));
}

function render(moveFocus = false) {
  const route = location.hash.slice(1);
  page = Object.hasOwn(sections, route) ? route : "home";
  document.querySelector("#nav").innerHTML = Object.entries(sections).map(([key, [label, symbol]]) =>
    `<a href="#${key}" ${key === page ? 'aria-current="page"' : ""}><span aria-hidden="true">${symbol}</span>${label}</a>`).join("");
  screen.innerHTML = { home, wellness, mind, care, circle }[page]();
  if (moveFocus) {
    window.scrollTo(0, 0);
    screen.focus({ preventScroll: true });
  }
}

function save(message) {
  try { localStorage.setItem("thrive-demo-v1", JSON.stringify(state)); } catch {}
  if (dialog.open) dialog.close();
  const action = opener?.dataset.action;
  render();
  const replacement = [...screen.querySelectorAll("[data-action]")].find(control => control.dataset.action === action);
  (replacement ?? screen).focus({ preventScroll: true });
  clearTimeout(toastTimer);
  status.textContent = message;
  toastTimer = setTimeout(() => { status.textContent = ""; }, 4200);
}

function modal(title, body, footer = button("Close", "close", "secondary")) {
  if (!dialog.open) opener = document.activeElement;
  dialog.innerHTML = `<h2 id="dialog-title">${title}</h2>${body}${footer ? actions(footer) : ""}`;
  if (!dialog.open) dialog.showModal();
  else {
    const titleElement = dialog.querySelector("h2");
    titleElement.tabIndex = -1;
    titleElement.focus();
    dialog.scrollTop = 0;
  }
}

function form(title, body, submit, label = "Save", extra = "") {
  modal(title, `<form>${body}${actions(`<button class="btn" type="submit">${label}</button>`, button("Cancel", "close", "secondary"), extra)}</form>`, "");
  dialog.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.target);
    submit(data);
  });
}

function confirmRemoval(title, description, action, label = "Remove") {
  form(title, `<p>${description}</p>`, action, label);
  dialog.querySelector('[type="submit"]').classList.add("danger");
  dialog.querySelector('[data-action="close"]').focus();
}

function editLog(kind) {
  const metric = metricTypes[kind];
  form(metric.action, metric.fields.map(args => field(...args)).join(""), data => {
    if (kind === "sleep") state.logs = state.logs.filter(item => item.kind !== kind || item.date !== day());
    state.logs.unshift({ kind, value: data.get("value"), note: data.get("note")?.trim(), date: day() });
    save(metric.label + " saved.");
  });
}

function moodForm() {
  const current = state.moods.find(item => item.date === day())?.mood;
  form("How are you feeling?", `<fieldset><legend>Choose one mood</legend><div class="moods">${Object.entries(moods).map(([word, symbol]) =>
    `<label><input type="radio" name="mood" value="${word}" required ${word === current ? "checked" : ""}><span><b aria-hidden="true">${symbol}</b>${word}</span></label>`).join("")}</div></fieldset>`,
    data => {
      state.moods = [{ mood: data.get("mood"), date: day() }, ...state.moods.filter(item => item.date !== day())];
      save("Mood saved.");
    }, "Save mood");
}

function journalForm(key) {
  const entry = state.journal.find(item => item.id === key);
  form(entry ? "Edit journal entry" : "New journal entry",
    `<label>What is on your mind today?<textarea name="entry" required maxlength="1200">${e(entry?.text ?? "")}</textarea></label>`,
    data => {
      const text = data.get("entry").trim();
      if (entry) entry.text = text;
      else state.journal.unshift({ id: id(), text, date: day() });
      save("Journal entry saved.");
    }, "Save entry");
}

function breathing() {
  modal("Guided breathing", '<p>Breathe comfortably as the guide changes. Stop whenever you like.</p><div class="breath" id="breath-phase" aria-live="polite">Ready</div>',
    button("Start", "start-breath") + button("Close", "close", "secondary"));
}

function toggleBreathing(control) {
  const phase = dialog.querySelector("#breath-phase");
  if (breathingTimer) {
    clearInterval(breathingTimer);
    breathingTimer = undefined;
    phase.textContent = "Ready";
    control.textContent = "Start";
  } else {
    phase.textContent = "Breathe in";
    control.textContent = "Stop";
    breathingTimer = setInterval(() => {
      phase.textContent = phase.textContent === "Breathe in" ? "Breathe out" : "Breathe in";
    }, 4000);
  }
}

function providerDetails(index) {
  const provider = providers[index];
  modal(provider.name, `<p>${provider.specialty}</p><p>${provider.description}</p><p>Sample times: ${provider.times.map(timeLabel).join(", ")}.</p>`,
    button("Choose a time", "book:" + index) + button("Close", "close", "secondary"));
}

function booking(index, existing, draft = {}) {
  const provider = providers[index];
  const selected = draft.time ?? existing?.time;
  form(existing ? "Reschedule appointment" : "Choose a consultation time",
    `<p>${provider.name} · Sample virtual consultation</p>
    ${field("date", "Date", "date", 'min="' + day() + '"', draft.date ?? existing?.date ?? day(1))}
    <label>Time<select name="time" required><option value="">Select a time</option>
    ${provider.times.map(time => `<option value="${time}" ${time === selected ? "selected" : ""}>${timeLabel(time)}</option>`).join("")}</select></label>`,
    data => {
      const date = data.get("date");
      const time = data.get("time");
      const select = dialog.querySelector("select");
      const taken = state.appointments.some(item => item !== existing && item.provider === index && item.date === date && item.time === time);
      if (taken || new Date(date + "T" + time) <= new Date()) {
        select.setCustomValidity(taken ? "This time is already booked. Choose another time." : "Choose a time in the future.");
        select.reportValidity();
        return;
      }
      const item = { id: existing?.id ?? id(), provider: index, date, time };
      form("Review appointment", `<p>${provider.name} · ${appointmentLabel(item)}</p><p>This is a sample virtual consultation.</p>`,
        () => {
          if (existing) Object.assign(existing, item);
          else state.appointments.push(item);
          save(existing ? "Sample appointment rescheduled." : "Sample appointment booked.");
        }, "Confirm appointment");
      dialog.querySelector("form .actions").append(makeButton("Change time", () => booking(index, existing, item)));
    }, "Review appointment");
}

function makeButton(label, action) {
  const control = document.createElement("button");
  control.type = "button";
  control.className = "btn secondary";
  control.textContent = label;
  control.addEventListener("click", action);
  return control;
}

function appointmentDetails(key) {
  const item = state.appointments.find(record => record.id === key);
  const controls = upcoming().includes(item) ?
    button("Reschedule", "reschedule:" + key) + button("Cancel appointment", "cancel-appointment:" + key, "danger") : "";
  modal(providers[item.provider].name, `<p>${appointmentLabel(item)} · Sample virtual consultation</p>`,
    controls + button("Close", "close", "secondary"));
}

function providerView(index = 0) {
  const visits = upcoming().filter(item => item.provider === index);
  const vitals = index === 0 ? ["pulse", "pressure"].map(kind => recent(kind)).filter(Boolean) : [];
  modal("Sample provider view", `<label>Provider<select id="provider-select">${providers.map((provider, choice) =>
    `<option value="${choice}" ${choice === index ? "selected" : ""}>${provider.name}</option>`).join("")}</select></label>
    ${section("Upcoming consultations", visits.map(item => card("Alya", appointmentLabel(item))).join("") || empty("No upcoming sample consultations."))}
    ${section("Authorised patient records", vitals.length ? '<p>Alya has allowed this provider to see her vital signs.</p>' +
      vitals.map(item => card(metricTypes[item.kind].label, logLabel(item))).join("") : empty("Alya has not authorised this provider to view any health records."))}`);
  dialog.querySelector("#provider-select").addEventListener("change", event => {
    providerView(Number(event.target.value));
    dialog.querySelector("#provider-select").focus();
  });
}

function familyForm(key) {
  const person = state.family.find(item => item.id === key);
  form(person ? "Manage sharing" : "Add family member",
    field("name", "Name", "text", 'maxlength="60"', person?.name) +
    field("relationship", "Relationship", "text", 'maxlength="40"', person?.relationship) +
    `<fieldset><legend>What can they view?</legend>${Object.entries(sharing).map(([value, label]) =>
      `<label class="check"><input type="checkbox" name="access" value="${value}" ${person?.access.includes(value) ? "checked" : ""}>${label}</label>`).join("")}</fieldset>
      <p>Uncheck any item to remove access. Mood and journal entries stay private.</p>`,
    data => {
      const record = { id: person?.id ?? id(), name: data.get("name").trim(), relationship: data.get("relationship").trim(), access: data.getAll("access") };
      if (person) Object.assign(person, record);
      else state.family.push(record);
      save(person ? "Sharing preferences saved." : "Family member added.");
    }, person ? "Save sharing" : "Add family member", person ? button("Remove member", "remove-family:" + key, "danger") : "");
}

function familyView(key) {
  const person = state.family.find(item => item.id === key);
  const views = {
    daily: () => metrics(),
    vitals: () => ["pulse", "pressure"].map(kind => recent(kind)).filter(Boolean).map(item => card(metricTypes[item.kind].label, logLabel(item))).join(""),
    reminders: () => state.reminders.map(item => card(e(item.name), timeLabel(item.time))).join(""),
    appointments: () => upcoming().map(item => card(providers[item.provider].name, appointmentLabel(item))).join("")
  };
  modal("Sample family view", `<p>Viewing as ${e(person.name)}. This view shows only the information Alya chose to share.</p>` +
    (person.access.map(category => section(sharing[category], views[category]() || empty("No sample entries yet."))).join("") ||
      empty("Alya hasn’t shared any information with this person.")));
}

const handlers = {
  log: editLog,
  mood: moodForm,
  journal: journalForm,
  breathing,
  "start-breath": (_, control) => toggleBreathing(control),
  reminder: () => form("Add medication reminder",
    '<p>Use a sample medicine name. This demo displays the reminder in the app.</p>' +
    field("name", "Medicine name", "text", 'maxlength="60"') + field("time", "Time", "time"),
    data => {
      state.reminders.push({ name: data.get("name").trim(), time: data.get("time") });
      save("Sample reminder added.");
    }, "Save reminder"),
  provider: key => providerDetails(Number(key)),
  book: key => booking(Number(key)),
  appointment: appointmentDetails,
  reschedule: key => {
    const item = state.appointments.find(record => record.id === key);
    booking(item.provider, item);
  },
  "cancel-appointment": key => confirmRemoval("Cancel this appointment?", "The sample appointment will be removed from your list.", () => {
    state.appointments = state.appointments.filter(item => item.id !== key);
    save("Sample appointment cancelled.");
  }, "Cancel appointment"),
  "provider-view": () => providerView(),
  family: familyForm,
  "family-view": familyView,
  "remove-family": key => confirmRemoval("Remove this family member?", "This will also remove all their sharing permissions.", () => {
    state.family = state.family.filter(item => item.id !== key);
    save("Family member removed.");
  }),
  close: () => dialog.close()
};

document.addEventListener("click", event => {
  const control = event.target.closest("button[data-action]");
  if (!control) return;
  const [name, key] = control.dataset.action.split(":");
  handlers[name](key, control);
});

dialog.addEventListener("input", event => {
  const field = event.target;
  if (field.matches("input, select, textarea")) field.setCustomValidity("");
  if (field.name === "date") field.form.elements.time.setCustomValidity("");
});

dialog.addEventListener("submit", event => {
  for (const field of event.target.querySelectorAll('input[type="text"], textarea')) {
    if (field.required && !field.value.trim()) {
      field.setCustomValidity("Please enter a value.");
      field.reportValidity();
      event.preventDefault();
      event.stopImmediatePropagation();
      break;
    }
  }
}, true);

dialog.addEventListener("close", () => {
  clearInterval(breathingTimer);
  breathingTimer = undefined;
  if (!dialog.open && opener?.isConnected) opener.focus({ preventScroll: true });
});
window.addEventListener("hashchange", () => {
  if (dialog.open) dialog.close();
  render(true);
});
render();
