const STORAGE_KEY = "nharik_state_v1";
const WATER_GOAL = 8;
const TABS = ["daily", "work", "todo", "shopping", "cycle"];

const PRAYERS = [
  { id: "fajr", label: "Fajr" },
  { id: "dhohr", label: "Dhohr" },
  { id: "asr", label: "Asr" },
  { id: "maghrib", label: "Maghrib" },
  { id: "isha", label: "Isha" }
];

const MED_LABELS = {
  0: [],
  1: [{ id: "sbe7", label: "Sbe7" }],
  2: [{ id: "sbe7", label: "Sbe7" }, { id: "lil", label: "Lil" }],
  3: [{ id: "sbe7", label: "Sbe7" }, { id: "gheda", label: "Gheda" }, { id: "lil", label: "Lil" }]
};

const MEALS = [
  { id: "ftour", label: "Ftour" },
  { id: "ghda", label: "Gheda" },
  { id: "acha", label: "3cha" },
  { id: "coffee", label: "Pause coffee" }
];

const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
const DROP_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`;
const EDIT_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getYesterdayKey() {
  const prev = new Date();
  prev.setDate(prev.getDate() - 1);
  const y = prev.getFullYear();
  const m = String(prev.getMonth() + 1).padStart(2, "0");
  const d = String(prev.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDateKey(key) {
  if (!key) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(parseDateKey(key));
}

function diffDays(startKey, endKey) {
  const ms = parseDateKey(endKey).getTime() - parseDateKey(startKey).getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

function addDays(key, days) {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatTodayLabel() {
  const formatted = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(new Date());
  return formatted
    .split(" ")
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

function defaultState() {
  return {
    date: getTodayKey(),
    activeTab: "daily",
    streak: 0,
    water: 0,
    prayers: {},
    quranDone: false,
    medFrequency: 3,
    meds: {},
    meals: {},
    workTodos: [],
    todos: [],
    shopping: [],
    cycle: {
      active: false,
      currentStart: null,
      avgCycleLength: 28,
      history: []
    },
    fastingDebt: 0
  };
}

function normalizeState(parsed) {
  const base = defaultState();
  const cycleRaw = parsed.cycle || {};
  return {
    ...base,
    ...parsed,
    activeTab: TABS.includes(parsed.activeTab) ? parsed.activeTab : "daily",
    prayers: parsed.prayers && typeof parsed.prayers === "object" ? parsed.prayers : {},
    quranDone: Boolean(parsed.quranDone),
    medFrequency: typeof parsed.medFrequency === "number" ? parsed.medFrequency : 3,
    meds: parsed.meds && typeof parsed.meds === "object" ? parsed.meds : {},
    meals: parsed.meals && typeof parsed.meals === "object" ? parsed.meals : {},
    workTodos: Array.isArray(parsed.workTodos) ? parsed.workTodos : [],
    todos: Array.isArray(parsed.todos) ? parsed.todos : [],
    shopping: Array.isArray(parsed.shopping) ? parsed.shopping : [],
    cycle: {
      active: Boolean(cycleRaw.active),
      currentStart: cycleRaw.currentStart || null,
      avgCycleLength: typeof cycleRaw.avgCycleLength === "number" ? cycleRaw.avgCycleLength : 28,
      history: Array.isArray(cycleRaw.history) ? cycleRaw.history : []
    },
    fastingDebt: typeof parsed.fastingDebt === "number" && parsed.fastingDebt >= 0 ? parsed.fastingDebt : 0
  };
}

function loadState() {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = normalizeState(JSON.parse(raw));

    if (parsed.date !== today) {
      const prayerCounted = parsed.cycle.active
        ? 0
        : Object.values(parsed.prayers).filter(Boolean).length;

      const completedYesterday =
        (parsed.water || 0) +
        prayerCounted +
        (parsed.quranDone ? 1 : 0) +
        Object.values(parsed.meds).filter(Boolean).length +
        Object.values(parsed.meals).filter(Boolean).length +
        parsed.workTodos.filter((t) => t.done).length +
        parsed.todos.filter((t) => t.done).length;

      let nextStreak = parsed.streak || 0;
      if (parsed.date === getYesterdayKey() && completedYesterday > 0) {
        nextStreak += 1;
      } else if (parsed.date !== getYesterdayKey()) {
        nextStreak = 0;
      }

      return {
        ...parsed,
        date: today,
        streak: nextStreak,
        water: 0,
        prayers: {},
        quranDone: false,
        meds: {},
        meals: {},
        workTodos: parsed.workTodos.filter((t) => !t.done),
        todos: parsed.todos.filter((t) => !t.done),
        shopping: parsed.shopping
      };
    }

    return parsed;
  } catch {
    return defaultState();
  }
}

let state = loadState();
let editingItem = null; // { listKey: "workTodos" | "todos" | "shopping", id: string }

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function recalculateAvgCycle() {
  const sorted = [...state.cycle.history]
    .filter((entry) => entry.start)
    .sort((a, b) => a.start.localeCompare(b.start));

  if (sorted.length < 2) {
    state.cycle.avgCycleLength = 28;
    return;
  }

  const diffs = [];
  for (let i = 1; i < sorted.length; i++) {
    const gap = diffDays(sorted[i - 1].start, sorted[i].start);
    if (gap >= 15 && gap <= 60) {
      diffs.push(gap);
    }
  }

  if (diffs.length === 0) {
    state.cycle.avgCycleLength = 28;
    return;
  }

  const sum = diffs.reduce((acc, n) => acc + n, 0);
  state.cycle.avgCycleLength = Math.round(sum / diffs.length);
}

function getMotivation(percent, completed) {
  if (completed === 0) return "B-chwaya b-chwaya, rak 9ad'ha!";
  if (percent < 30) return "Bdeya behya! Kammel hakka 💪";
  if (percent < 70) return "Mechi mrigel! Nos el thniya 🌱";
  if (percent < 100) return "9rib tkammel! Bravo 3lik ✨";
  return "M3allem! Nharek mrigel 100% 🎉";
}

function setActiveTab(tab) {
  if (!TABS.includes(tab)) return;
  state.activeTab = tab;
  editingItem = null;
  saveState();
  renderTabs();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderTabs() {
  for (const tab of TABS) {
    const isActive = state.activeTab === tab;
    const panel = document.getElementById(`panel-${tab}`);
    const navBtn = document.getElementById(`tab-${tab}`);
    if (panel) panel.hidden = !isActive;
    if (navBtn) {
      navBtn.classList.toggle("active", isActive);
      navBtn.setAttribute("aria-selected", String(isActive));
    }
  }
}

function renderTaskList(listKey, listElId, emptyElId, countElId) {
  const items = state[listKey];
  const doneCount = items.filter((t) => t.done).length;
  const totalCount = items.length;
  document.getElementById(countElId).textContent = `${doneCount} / ${totalCount}`;

  const listEl = document.getElementById(listElId);
  const emptyEl = document.getElementById(emptyElId);
  listEl.innerHTML = "";
  emptyEl.hidden = totalCount > 0;

  for (const item of items) {
    const li = document.createElement("li");
    li.className = `todo-item${item.done ? " is-checked" : ""}`;

    const isEditing =
      editingItem && editingItem.listKey === listKey && editingItem.id === item.id;

    if (isEditing) {
      const form = document.createElement("form");
      form.className = "todo-edit-form";

      const input = document.createElement("input");
      input.type = "text";
      input.className = "todo-edit-input";
      input.value = item.text;
      input.maxLength = 140;
      input.setAttribute("aria-label", "Modifier la tâche");

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "todo-save";
      saveBtn.setAttribute("aria-label", "Enregistrer");
      saveBtn.innerHTML = CHECK_SVG;

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "todo-cancel";
      cancelBtn.setAttribute("aria-label", "Annuler");
      cancelBtn.textContent = "×";
      cancelBtn.addEventListener("click", () => {
        editingItem = null;
        render();
      });

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const nextText = input.value.trim();
        if (!nextText) return;
        item.text = nextText;
        editingItem = null;
        saveState();
        render();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          editingItem = null;
          render();
        }
      });

      form.append(input, saveBtn, cancelBtn);
      li.appendChild(form);
      listEl.appendChild(li);

      requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
      continue;
    }

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "todo-toggle";
    toggleBtn.setAttribute("aria-pressed", String(item.done));

    const circle = document.createElement("span");
    circle.className = "check-circle";
    circle.innerHTML = CHECK_SVG;

    const textSpan = document.createElement("span");
    textSpan.className = "todo-text";
    textSpan.textContent = item.text;

    toggleBtn.append(circle, textSpan);
    toggleBtn.addEventListener("click", () => {
      item.done = !item.done;
      saveState();
      render();
    });

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "todo-edit";
    editBtn.setAttribute("aria-label", `Modifier ${item.text}`);
    editBtn.innerHTML = EDIT_SVG;
    editBtn.addEventListener("click", () => {
      editingItem = { listKey, id: item.id };
      render();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "todo-delete";
    delBtn.setAttribute("aria-label", `Supprimer ${item.text}`);
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      state[listKey] = state[listKey].filter((t) => t.id !== item.id);
      if (editingItem && editingItem.id === item.id) editingItem = null;
      saveState();
      render();
    });

    actions.append(editBtn, delBtn);
    li.append(toggleBtn, actions);
    listEl.appendChild(li);
  }
}

function renderCycle() {
  const active = state.cycle.active;
  const toggleBtn = document.getElementById("cycle-active-toggle");
  toggleBtn.classList.toggle("active", active);
  toggleBtn.setAttribute("aria-pressed", String(active));

  document.getElementById("cycle-toggle-title").textContent = active
    ? "Règle active (Slet en pause)"
    : "Règle taw (Pause Slet)";
  document.getElementById("cycle-toggle-sub").textContent = active
    ? "Click ki toufa bch traja3 el slet"
    : "Click ki tebda bch ybloqui el slet";

  recalculateAvgCycle();
  const sorted = [...state.cycle.history]
    .filter((entry) => entry.start)
    .sort((a, b) => b.start.localeCompare(a.start));

  const predictionEl = document.getElementById("cycle-prediction");
  const avgEl = document.getElementById("cycle-avg");
  avgEl.textContent = `Cycle moyen: ${state.cycle.avgCycleLength} jours`;

  if (sorted.length === 0) {
    predictionEl.textContent = "Mazel ma fammech historique.";
  } else {
    const lastStart = sorted[0].start;
    const nextDateKey = addDays(lastStart, state.cycle.avgCycleLength);
    const daysLeft = diffDays(getTodayKey(), nextDateKey);
    if (daysLeft > 0) {
      predictionEl.textContent = `${formatDateKey(nextDateKey)} (ba9i ~${daysLeft} nhar)`;
    } else if (daysLeft === 0) {
      predictionEl.textContent = `${formatDateKey(nextDateKey)} (lyoum ta9riban)`;
    } else {
      predictionEl.textContent = `${formatDateKey(nextDateKey)} (fet ~${Math.abs(daysLeft)} nhar)`;
    }
  }

  const historyList = document.getElementById("cycle-history");
  const historyEmpty = document.getElementById("cycle-history-empty");
  historyList.innerHTML = "";
  historyEmpty.hidden = sorted.length > 0;

  for (const entry of sorted) {
    const li = document.createElement("li");
    li.className = "history-item";

    const info = document.createElement("div");
    info.className = "history-info";

    const datesSpan = document.createElement("span");
    datesSpan.className = "history-dates";
    datesSpan.textContent = entry.end
      ? `${formatDateKey(entry.start)} → ${formatDateKey(entry.end)}`
      : `${formatDateKey(entry.start)} → en cours`;

    const metaSpan = document.createElement("span");
    metaSpan.className = "history-meta";
    if (entry.end) {
      const dur = Math.max(1, diffDays(entry.start, entry.end) + 1);
      metaSpan.textContent = `${dur} jour${dur > 1 ? "s" : ""}`;
    } else {
      const dur = Math.max(1, diffDays(entry.start, getTodayKey()) + 1);
      metaSpan.textContent = `Jour ${dur}`;
    }

    info.append(datesSpan, metaSpan);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "todo-delete";
    delBtn.setAttribute("aria-label", `Supprimer ${entry.start}`);
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      state.cycle.history = state.cycle.history.filter((h) => h.id !== entry.id);
      if (state.cycle.currentStart === entry.start && !entry.end) {
        state.cycle.active = false;
        state.cycle.currentStart = null;
      }
      saveState();
      render();
    });

    li.append(info, delBtn);
    historyList.appendChild(li);
  }

  // Siyem counter
  document.getElementById("fasting-count").textContent = String(state.fastingDebt);
  document.getElementById("fasting-minus").disabled = state.fastingDebt <= 0;
}

function render() {
  document.getElementById("today-date").textContent = formatTodayLabel();
  renderTabs();

  const streakBadge = document.getElementById("streak-badge");
  if (state.streak > 0) {
    streakBadge.hidden = false;
    document.getElementById("streak-count").textContent = String(state.streak);
  } else {
    streakBadge.hidden = true;
  }

  // Water
  document.getElementById("water-count").textContent = `${state.water} / ${WATER_GOAL}`;
  document.getElementById("water-minus").disabled = state.water <= 0;
  document.getElementById("water-plus").disabled = state.water >= WATER_GOAL;

  const dropsEl = document.getElementById("water-drops");
  dropsEl.innerHTML = "";
  for (let i = 1; i <= WATER_GOAL; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `drop-btn${i <= state.water ? " filled" : ""}`;
    btn.setAttribute("aria-label", `${i} verre${i > 1 ? "s" : ""} d'eau`);
    btn.innerHTML = DROP_SVG;
    btn.addEventListener("click", () => {
      state.water = state.water === i ? i - 1 : i;
      saveState();
      render();
    });
    dropsEl.appendChild(btn);
  }

  // Prayers (blocked/paused during Règle)
  const prayerPaused = state.cycle.active;
  const prayerCard = document.getElementById("prayer-card");
  const prayerBanner = document.getElementById("prayer-paused-banner");
  const prayerSubtitle = document.getElementById("prayer-subtitle");
  prayerCard.classList.toggle("is-paused", prayerPaused);
  prayerBanner.hidden = !prayerPaused;

  const prayerDone = prayerPaused
    ? 0
    : PRAYERS.filter((p) => Boolean(state.prayers[p.id])).length;

  if (prayerPaused) {
    document.getElementById("prayer-count").textContent = "Pause";
    prayerSubtitle.textContent = "En pause (Règle)";
  } else {
    document.getElementById("prayer-count").textContent = `${prayerDone} / ${PRAYERS.length}`;
    prayerSubtitle.textContent = "5 wa9tet f nhar";
  }

  const prayerGrid = document.getElementById("prayer-grid");
  prayerGrid.innerHTML = "";
  for (const prayer of PRAYERS) {
    const done = Boolean(state.prayers[prayer.id]);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.disabled = prayerPaused;
    btn.className = `prayer-btn${!prayerPaused && done ? " done" : ""}`;
    btn.setAttribute("aria-pressed", String(!prayerPaused && done));
    btn.innerHTML = `
      <span class="check-circle">${CHECK_SVG}</span>
      <span class="prayer-label">${prayer.label}</span>
    `;
    btn.addEventListener("click", () => {
      if (state.cycle.active) return;
      state.prayers[prayer.id] = !done;
      saveState();
      render();
    });
    prayerGrid.appendChild(btn);
  }

  // Quran (1 page check)
  const quranBtn = document.getElementById("quran-toggle");
  quranBtn.classList.toggle("is-checked", state.quranDone);
  quranBtn.setAttribute("aria-pressed", String(state.quranDone));
  quranBtn.querySelector(".check-circle").innerHTML = CHECK_SVG;
  document.getElementById("quran-label").textContent = state.quranDone ? "Fait ✓" : "1 page";

  // Medicine
  document.querySelectorAll("#med-frequency .seg-btn").forEach((btn) => {
    const freq = Number(btn.dataset.freq);
    btn.classList.toggle("active", freq === state.medFrequency);
  });

  const medSlots = MED_LABELS[state.medFrequency] || [];
  const medDosesEl = document.getElementById("med-doses");
  medDosesEl.innerHTML = "";

  if (medSlots.length === 0) {
    const p = document.createElement("p");
    p.className = "med-empty";
    p.textContent = "Ma famma hata dwa lyoum.";
    medDosesEl.appendChild(p);
  } else {
    for (const slot of medSlots) {
      const taken = Boolean(state.meds[slot.id]);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `med-btn${taken ? " is-checked" : ""}`;
      btn.setAttribute("aria-pressed", String(taken));
      btn.innerHTML = `
        <span class="check-circle">${CHECK_SVG}</span>
        <span>${slot.label}</span>
      `;
      btn.addEventListener("click", () => {
        state.meds[slot.id] = !taken;
        saveState();
        render();
      });
      medDosesEl.appendChild(btn);
    }
  }

  // Meals & Coffee Pause
  const mealsDone = MEALS.filter((m) => Boolean(state.meals[m.id])).length;
  document.getElementById("meals-count").textContent = `${mealsDone} / ${MEALS.length}`;
  const mealsGrid = document.getElementById("meals-grid");
  mealsGrid.innerHTML = "";
  for (const meal of MEALS) {
    const done = Boolean(state.meals[meal.id]);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `meal-btn${done ? " is-checked" : ""}`;
    btn.setAttribute("aria-pressed", String(done));
    btn.innerHTML = `
      <span class="check-circle">${CHECK_SVG}</span>
      <span>${meal.label}</span>
    `;
    btn.addEventListener("click", () => {
      state.meals[meal.id] = !done;
      saveState();
      render();
    });
    mealsGrid.appendChild(btn);
  }

  // Lists: 5edma, To-Do, Mochtarayet
  renderTaskList("workTodos", "work-list", "work-empty", "work-count");
  renderTaskList("todos", "todo-list", "todo-empty", "todo-count");
  renderTaskList("shopping", "shopping-list", "shopping-empty", "shopping-count");

  const hasDoneShopping = state.shopping.some((s) => s.done);
  document.getElementById("shopping-clear-wrap").hidden = !hasDoneShopping;

  // Cycle & Siyem
  renderCycle();

  // Global Progression & Streak base (excludes 9adhya and Règle/Siyem; prayers excluded when paused by Règle)
  const medDone = medSlots.filter((s) => Boolean(state.meds[s.id])).length;
  const prayerTotal = prayerPaused ? 0 : PRAYERS.length;
  const quranTotal = 1;
  const quranDoneCount = state.quranDone ? 1 : 0;
  const workDone = state.workTodos.filter((t) => t.done).length;
  const todoDone = state.todos.filter((t) => t.done).length;

  const totalItems =
    WATER_GOAL +
    prayerTotal +
    quranTotal +
    medSlots.length +
    MEALS.length +
    state.workTodos.length +
    state.todos.length;

  const completedItems =
    state.water +
    prayerDone +
    quranDoneCount +
    medDone +
    mealsDone +
    workDone +
    todoDone;

  const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  document.getElementById("progress-percent").textContent = `${percent}%`;
  document.getElementById("progress-fill").style.width = `${percent}%`;
  document.getElementById("progress-bar-wrap").setAttribute("aria-valuenow", String(percent));
  document.getElementById("progress-summary").textContent = `${completedItems} / ${totalItems} complétés`;
  document.getElementById("motivation-text").textContent = getMotivation(percent, completedItems);
}

// Bottom navigation listeners
document.querySelectorAll(".bottom-nav .nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveTab(btn.dataset.tab);
  });
});

// Water controls
document.getElementById("water-plus").addEventListener("click", () => {
  if (state.water < WATER_GOAL) {
    state.water += 1;
    saveState();
    render();
  }
});

document.getElementById("water-minus").addEventListener("click", () => {
  if (state.water > 0) {
    state.water -= 1;
    saveState();
    render();
  }
});

// Quran toggle
document.getElementById("quran-toggle").addEventListener("click", () => {
  state.quranDone = !state.quranDone;
  saveState();
  render();
});

// Medicine frequency
document.querySelectorAll("#med-frequency .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.medFrequency = Number(btn.dataset.freq);
    saveState();
    render();
  });
});

// Task form helper
function bindTaskForm(formId, inputId, listKey) {
  document.getElementById(formId).addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById(inputId);
    const text = input.value.trim();
    if (!text) return;

    state[listKey].unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      done: false
    });
    input.value = "";
    saveState();
    render();
  });
}

bindTaskForm("work-form", "work-input", "workTodos");
bindTaskForm("todo-form", "todo-input", "todos");
bindTaskForm("shopping-form", "shopping-input", "shopping");

// Clear bought shopping items
document.getElementById("shopping-clear-done").addEventListener("click", () => {
  state.shopping = state.shopping.filter((item) => !item.done);
  saveState();
  render();
});

// Cycle active toggle (pauses/blocks prayers so streak doesn't drop)
document.getElementById("cycle-active-toggle").addEventListener("click", () => {
  const today = getTodayKey();
  if (!state.cycle.active) {
    state.cycle.active = true;
    state.cycle.currentStart = today;
    const hasOpen = state.cycle.history.some((h) => !h.end);
    if (!hasOpen) {
      state.cycle.history.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        start: today,
        end: null
      });
    }
  } else {
    state.cycle.active = false;
    const openEntry = state.cycle.history.find((h) => !h.end);
    if (openEntry) {
      openEntry.end = today;
    }
    state.cycle.currentStart = null;
  }
  saveState();
  render();
});

// Manual cycle history add
document.getElementById("cycle-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const startInput = document.getElementById("cycle-start-input");
  const endInput = document.getElementById("cycle-end-input");
  const start = startInput.value;
  const end = endInput.value || null;
  if (!start) return;
  if (end && end < start) {
    alert("Date fin lazem tkoun ba3d date début.");
    return;
  }

  state.cycle.history.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    start,
    end
  });
  startInput.value = "";
  endInput.value = "";
  saveState();
  render();
});

// Fasting (Siyem) counter
document.getElementById("fasting-plus").addEventListener("click", () => {
  state.fastingDebt += 1;
  saveState();
  render();
});

document.getElementById("fasting-minus").addEventListener("click", () => {
  if (state.fastingDebt > 0) {
    state.fastingDebt -= 1;
    saveState();
    render();
  }
});

// Reset day
document.getElementById("reset-day").addEventListener("click", () => {
  if (!confirm("T-heb t-reseti el journée mta3 lyoum?")) return;
  state.water = 0;
  state.prayers = {};
  state.quranDone = false;
  state.meds = {};
  state.meals = {};
  state.workTodos = state.workTodos.map((t) => ({ ...t, done: false }));
  state.todos = state.todos.map((t) => ({ ...t, done: false }));
  state.shopping = state.shopping.map((t) => ({ ...t, done: false }));
  saveState();
  render();
});

// Register Service Worker for offline PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

render();
