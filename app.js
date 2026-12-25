const STORAGE_KEY = "fieldnotes.assignments.v1";

const relativeDate = (offset) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return toDateInputValue(date);
};

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeStarterAssignments() {
  return [
    { id: "seed-bio", title: "Sketch the life cycle of a fern", subject: "Biology", dueDate: relativeDate(1), priority: "high", notes: "Label each stage in your field journal.", completed: false },
    { id: "seed-lit", title: "Read The Yellow Wallpaper", subject: "Literature", dueDate: relativeDate(2), priority: "medium", notes: "", completed: false },
    { id: "seed-math", title: "Problem set: sequences & series", subject: "Mathematics", dueDate: relativeDate(4), priority: "medium", notes: "", completed: false },
    { id: "seed-history", title: "Gather sources for oral history", subject: "History", dueDate: relativeDate(6), priority: "low", notes: "", completed: false },
    { id: "seed-done", title: "Review notes from the first lecture", subject: "Biology", dueDate: relativeDate(-1), priority: "low", notes: "", completed: true },
  ];
}

function loadAssignments() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return makeStarterAssignments();
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Saved assignments are not a list.");
    return parsed;
  } catch (error) {
    console.error("Could not load saved assignments.", error);
    return makeStarterAssignments();
  }
}

let assignments = loadAssignments();
let activeFilter = "all";
let activeSubject = "";

const list = document.querySelector("#assignment-list");
const emptyState = document.querySelector("#empty-state");
const dialog = document.querySelector("#assignment-dialog");
const form = document.querySelector("#assignment-form");
const searchBox = document.querySelector("#search-box");
const searchInput = document.querySelector("#search-input");

function saveAssignments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
  } catch (error) {
    console.error("Could not save assignments.", error);
  }
}

function parseDate(value) {
  return new Date(`${value}T12:00:00`);
}

function formatDueDate(value) {
  const date = parseDate(value);
  const today = parseDate(toDateInputValue(new Date()));
  const difference = Math.round((date - today) / 86400000);
  if (difference === 0) return "Due today";
  if (difference === 1) return "Due tomorrow";
  if (difference === -1) return "Due yesterday";
  return `Due ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date)}`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function getVisibleAssignments() {
  const query = searchInput.value.trim().toLowerCase();
  return assignments
    .filter((assignment) => activeFilter === "all"
      || (activeFilter === "active" && !assignment.completed)
      || (activeFilter === "completed" && assignment.completed))
    .filter((assignment) => !activeSubject || assignment.subject === activeSubject)
    .filter((assignment) => !query
      || `${assignment.title} ${assignment.subject} ${assignment.notes || ""}`.toLowerCase().includes(query))
    .sort((a, b) => {
      if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
      return a.dueDate.localeCompare(b.dueDate);
    });
}

function updateSummary() {
  const completed = assignments.filter((assignment) => assignment.completed).length;
  const total = assignments.length;
  const percentage = total ? Math.round((completed / total) * 100) : 0;
  const today = parseDate(toDateInputValue(new Date()));
  const weekEnd = new Date(today);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const dueSoon = assignments.filter((assignment) => {
    const due = parseDate(assignment.dueDate);
    return !assignment.completed && due >= today && due < weekEnd;
  }).length;

  document.querySelector("#progress-percent").textContent = percentage;
  document.querySelector("#ring-number").textContent = `${percentage}%`;
  document.querySelector("#progress-completed").textContent = `${completed} of ${total}`;
  document.querySelector("#progress-ring").style.background = `conic-gradient(#719072 ${percentage}%, #e6eadd ${percentage}%)`;
  document.querySelector("#progress-ring").setAttribute("aria-label", `${percentage}% complete`);
  document.querySelector("#due-soon-count").textContent = dueSoon;
  document.querySelector("#done-count").textContent = completed;
  document.querySelector("#nav-all").textContent = total;
  document.querySelector("#nav-active").textContent = total - completed;
  document.querySelector("#nav-completed").textContent = completed;

  const upcoming = assignments
    .filter((assignment) => !assignment.completed && assignment.dueDate >= toDateInputValue(today))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);
  document.querySelector("#upcoming-list").innerHTML = upcoming.map((assignment) => {
    const date = parseDate(assignment.dueDate);
    return `<div class="upcoming-item">
      <div class="upcoming-date"><span>${escapeHTML(new Intl.DateTimeFormat("en", { weekday: "short" }).format(date))}</span><strong>${date.getDate()}</strong></div>
      <div class="upcoming-copy"><strong>${escapeHTML(assignment.title)}</strong><span>${escapeHTML(assignment.subject)} · ${escapeHTML(formatDueDate(assignment.dueDate))}</span></div>
    </div>`;
  }).join("");
  document.querySelector("#no-upcoming").hidden = upcoming.length > 0;
}

function renderAssignments() {
  const visible = getVisibleAssignments();
  list.innerHTML = visible.map((assignment) => `
    <article class="assignment-card${assignment.completed ? " is-complete" : ""}" data-id="${escapeHTML(assignment.id)}">
      <button class="task-check" data-action="toggle" aria-label="${assignment.completed ? "Mark incomplete" : "Mark complete"}">
        ${assignment.completed ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 6 2.5 2.5L10 3"/></svg>' : ""}
      </button>
      <div class="task-copy">
        <div class="task-title-row"><span class="assignment-title">${escapeHTML(assignment.title)}</span></div>
        <span class="task-subject">${escapeHTML(assignment.subject)}${assignment.notes ? ` · ${escapeHTML(assignment.notes)}` : ""}</span>
      </div>
      <div class="task-meta">
        <span class="priority priority-${escapeHTML(assignment.priority)}" title="${escapeHTML(assignment.priority)} priority"></span>
        <span class="task-due${!assignment.completed && assignment.dueDate <= toDateInputValue(new Date()) ? " is-soon" : ""}">${escapeHTML(formatDueDate(assignment.dueDate))}</span>
        <button class="delete-task" data-action="delete" aria-label="Delete ${escapeHTML(assignment.title)}" title="Delete assignment">×</button>
      </div>
    </article>`).join("");
  emptyState.hidden = visible.length > 0;
  list.hidden = visible.length === 0;
  document.querySelector("#assignment-count").textContent = visible.length;
  document.querySelector("#list-title").firstChild.textContent = activeSubject ? `${activeSubject} assignments ` : activeFilter === "completed" ? "Completed assignments " : activeFilter === "active" ? "In progress " : "Your assignments ";
  updateSummary();
}

function setFilter(filter) {
  activeFilter = filter;
  activeSubject = "";
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("is-selected", button.dataset.filter === filter));
  document.querySelectorAll(".subject-link").forEach((button) => button.classList.remove("is-selected"));
  document.querySelector("#current-view").textContent = filter === "all" ? "ALL ASSIGNMENTS" : filter === "active" ? "IN PROGRESS" : "COMPLETED";
  renderAssignments();
}

function openDialog() {
  form.reset();
  form.elements.dueDate.value = relativeDate(1);
  dialog.showModal();
  form.elements.title.focus();
}

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

document.querySelectorAll(".subject-link").forEach((button) => {
  button.addEventListener("click", () => {
    activeSubject = activeSubject === button.dataset.subject ? "" : button.dataset.subject;
    activeFilter = "all";
    document.querySelectorAll(".nav-link").forEach((nav) => nav.classList.toggle("is-selected", nav.dataset.filter === "all" && !activeSubject));
    document.querySelectorAll(".subject-link").forEach((subject) => subject.classList.toggle("is-selected", subject.dataset.subject === activeSubject));
    document.querySelector("#current-view").textContent = activeSubject ? activeSubject.toUpperCase() : "ALL ASSIGNMENTS";
    renderAssignments();
  });
});

list.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const card = button.closest(".assignment-card");
  const assignment = assignments.find((item) => item.id === card.dataset.id);
  if (!assignment) return;
  if (button.dataset.action === "toggle") assignment.completed = !assignment.completed;
  if (button.dataset.action === "delete") assignments = assignments.filter((item) => item.id !== assignment.id);
  saveAssignments();
  renderAssignments();
});

document.querySelector("#open-form").addEventListener("click", openDialog);
document.querySelector("#empty-add").addEventListener("click", openDialog);
document.querySelector("#close-form").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const title = String(data.get("title")).trim();
  if (!title) return;
  assignments.push({
    id: crypto.randomUUID(),
    title,
    subject: String(data.get("subject")),
    dueDate: String(data.get("dueDate")),
    priority: String(data.get("priority")),
    notes: String(data.get("notes")).trim(),
    completed: false,
  });
  saveAssignments();
  dialog.close();
  setFilter("all");
  renderAssignments();
});

document.querySelector("#search-toggle").addEventListener("click", () => {
  searchBox.classList.toggle("is-open");
  if (searchBox.classList.contains("is-open")) searchInput.focus();
  else {
    searchInput.value = "";
    renderAssignments();
  }
});
searchInput.addEventListener("input", renderAssignments);

const now = new Date();
document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(now);
document.querySelector("#rail-weekday").textContent = new Intl.DateTimeFormat("en", { weekday: "long" }).format(now);
document.querySelector("#rail-date").textContent = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" }).format(now);
renderAssignments();
