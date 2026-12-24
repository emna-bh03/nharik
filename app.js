const STORAGE_KEY = "nharik_state_v1";
const WATER_GOAL = 8;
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

const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
const DROP_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`;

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
    streak: 0,
    water: 0,
    prayers: {},
    medFrequency: 3,
    meds: {},
    todos: []
  };
}

function loadState() {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);

    if (parsed.date !== today) {
      // Roll over to a new day: keep streak if yesterday had progress, keep unfinished tasks
      const completedYesterday =
        (parsed.water || 0) +
        Object.values(parsed.prayers || {}).filter(Boolean).length +
        Object.values(parsed.meds || {}).filter(Boolean).length +
        (parsed.todos || []).filter((t) => t.done).length;

      let nextStreak = parsed.streak || 0;
      if (parsed.date === getYesterdayKey() && completedYesterday > 0) {
        nextStreak += 1;
      } else if (parsed.date !== getYesterdayKey()) {
        nextStreak = 0;
      }

      return {
        date: today,
        streak: nextStreak,
        water: 0,
        prayers: {},
        medFrequency: typeof parsed.medFrequency === "number" ? parsed.medFrequency : 3,
        meds: {},
        todos: Array.isArray(parsed.todos) ? parsed.todos.filter((t) => !t.done) : []
      };
    }

    return {
      ...defaultState(),
      ...parsed,
      prayers: parsed.prayers || {},
      meds: parsed.meds || {},
      todos: Array.isArray(parsed.todos) ? parsed.todos : []
    };
  } catch {
    return defaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function getMotivation(percent, completed) {
  if (completed === 0) return "B-chwaya b-chwaya, rak 9ad'ha!";
  if (percent < 30) return "Bdeya behya! Kammel hakka 💪";
  if (percent < 70) return "Mechi mrigel! Nos el thniya 🌱";
  if (percent < 100) return "9rib tkammel! Bravo 3lik ✨";
  return "M3allem! Nharek mrigel 100% 🎉";
}

function render() {
  document.getElementById("today-date").textContent = formatTodayLabel();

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

  // Prayers
  const prayerDone = PRAYERS.filter((p) => Boolean(state.prayers[p.id])).length;
  document.getElementById("prayer-count").textContent = `${prayerDone} / ${PRAYERS.length}`;

  const prayerGrid = document.getElementById("prayer-grid");
  prayerGrid.innerHTML = "";
  for (const prayer of PRAYERS) {
    const done = Boolean(state.prayers[prayer.id]);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `prayer-btn${done ? " done" : ""}`;
    btn.setAttribute("aria-pressed", String(done));
    btn.innerHTML = `
      <span class="check-circle">${CHECK_SVG}</span>
      <span class="prayer-label">${prayer.label}</span>
    `;
    btn.addEventListener("click", () => {
      state.prayers[prayer.id] = !done;
      saveState();
      render();
    });
    prayerGrid.appendChild(btn);
  }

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

  // To-Do List
  const todoDone = state.todos.filter((t) => t.done).length;
  const todoTotal = state.todos.length;
  document.getElementById("todo-count").textContent = `${todoDone} / ${todoTotal}`;

  const todoListEl = document.getElementById("todo-list");
  const todoEmptyEl = document.getElementById("todo-empty");
  todoListEl.innerHTML = "";
  todoEmptyEl.hidden = todoTotal > 0;

  for (const todo of state.todos) {
    const li = document.createElement("li");
    li.className = `todo-item${todo.done ? " is-checked" : ""}`;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "todo-toggle";
    toggleBtn.setAttribute("aria-pressed", String(todo.done));

    const circle = document.createElement("span");
    circle.className = "check-circle";
    circle.innerHTML = CHECK_SVG;

    const textSpan = document.createElement("span");
    textSpan.className = "todo-text";
    textSpan.textContent = todo.text;

    toggleBtn.append(circle, textSpan);
    toggleBtn.addEventListener("click", () => {
      todo.done = !todo.done;
      saveState();
      render();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "todo-delete";
    delBtn.setAttribute("aria-label", `Supprimer ${todo.text}`);
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      state.todos = state.todos.filter((t) => t.id !== todo.id);
      saveState();
      render();
    });

    li.append(toggleBtn, delBtn);
    todoListEl.appendChild(li);
  }

  // Overall progression
  const medDone = medSlots.filter((s) => Boolean(state.meds[s.id])).length;
  const totalItems = WATER_GOAL + PRAYERS.length + medSlots.length + todoTotal;
  const completedItems = state.water + prayerDone + medDone + todoDone;
  const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  document.getElementById("progress-percent").textContent = `${percent}%`;
  document.getElementById("progress-fill").style.width = `${percent}%`;
  document.getElementById("progress-bar-wrap").setAttribute("aria-valuenow", String(percent));
  document.getElementById("progress-summary").textContent = `${completedItems} / ${totalItems} complétés`;
  document.getElementById("motivation-text").textContent = getMotivation(percent, completedItems);
}

// Event listeners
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

document.querySelectorAll("#med-frequency .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.medFrequency = Number(btn.dataset.freq);
    saveState();
    render();
  });
});

document.getElementById("todo-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("todo-input");
  const text = input.value.trim();
  if (!text) return;

  state.todos.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    done: false
  });
  input.value = "";
  saveState();
  render();
});

document.getElementById("reset-day").addEventListener("click", () => {
  if (!confirm("T-heb t-reseti el journée mta3 lyoum?")) return;
  state.water = 0;
  state.prayers = {};
  state.meds = {};
  state.todos = state.todos.map((t) => ({ ...t, done: false }));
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
