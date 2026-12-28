function formatDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function addBadge(element, className, text) {
    const badge = document.createElement("span");
    badge.className = className;
    badge.textContent = text;
    element.append(badge);
}

function markToday(day) {
    if (day.classList.contains("is-today")) {
        return;
    }

    day.classList.add("is-today");
    day.setAttribute("aria-current", "date");
    const dateElement = day.querySelector(".cal-date");

    if (dateElement && !dateElement.querySelector(".cal-badge")) {
        addBadge(dateElement, "cal-badge", "Today");
    }
}

// data/services.yaml holds explicit Monday-Sunday week blocks. Reveal the panel
// containing today (or the next queued week) and update the heading; other
// queued panels stay hidden until their date.
function initializeQueuedWeeks() {
    const panels = [...document.querySelectorAll(".cal-week-panel[data-week-start]")];

    if (!panels.length) {
        return;
    }

    const today = formatDateKey(new Date());
    let active = panels.find(
        (panel) => panel.dataset.weekStart <= today && today <= panel.dataset.weekEnd
    );

    if (!active) {
        active = panels.find((panel) => panel.dataset.weekEnd >= today);
    }

    if (!active) {
        active = panels[panels.length - 1];
    }

    panels.forEach((panel) => {
        panel.hidden = panel !== active;
    });

    const label = document.querySelector(".cal-week");

    if (label && active.dataset.weekLabel) {
        label.textContent = active.dataset.weekLabel;
    }
}

// Each queued Sunday card carries data-next-date. Show the first on or after the
// visitor's date so queued weeks do not go stale between rebuilds.
function initializeNextServiceQueue() {
    const cards = [...document.querySelectorAll(".next-service[data-next-date]")];

    if (!cards.length) {
        return;
    }

    const today = formatDateKey(new Date());

    cards.forEach((card) => {
        card.hidden = true;
    });

    const next = cards.find((card) => card.dataset.nextDate >= today);

    if (next) {
        next.hidden = false;
    }
}

function initializeTimetable() {
    const days = [...document.querySelectorAll(".cal-day[data-date]")];

    if (!days.length) {
        return;
    }

    const today = formatDateKey(new Date());

    days.forEach((day) => {
        if (day.dataset.date === today) {
            markToday(day);
        }
    });
}

function initializeServiceDialog() {
    const dialog = document.querySelector(".service-dialog");

    if (!dialog) {
        return;
    }

    const fields = {
        date: dialog.querySelector("[data-dialog-date]"),
        name: dialog.querySelector("[data-dialog-name]"),
        time: dialog.querySelector("[data-dialog-time]"),
        location: dialog.querySelector("[data-dialog-location]"),
        actions: dialog.querySelector(".service-dialog-actions"),
        map: dialog.querySelector("[data-dialog-map]"),
        note: dialog.querySelector("[data-dialog-note]"),
    };

    const openDialog = (button) => {
        const data = button.dataset;
        fields.date.textContent = data.serviceDate || "";
        fields.name.textContent = data.serviceName || "";
        fields.time.textContent = data.serviceTime || "";
        fields.location.textContent = data.serviceLocation || "";
        fields.location.hidden = !data.serviceLocation;
        fields.actions.hidden = !data.serviceMap;
        if (data.serviceMap) {
            fields.map.href = data.serviceMap;
            fields.map.hidden = false;
        } else {
            fields.map.removeAttribute("href");
            fields.map.hidden = true;
        }
        fields.note.textContent = data.serviceNote || "";
        fields.note.hidden = !data.serviceNote;

        if (typeof dialog.showModal === "function") {
            dialog.showModal();
        } else {
            dialog.setAttribute("open", "");
        }
        // Move focus off the close button so its focus ring is not shown on
        // open; Tab still reaches the close button and the directions link.
        dialog.focus();
    };

    document.querySelectorAll(".cal-svc-button").forEach((button) => {
        button.addEventListener("click", () => openDialog(button));
    });

    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
}

function initializePastDaysCollapse() {
    const toggle = document.querySelector(".cal-past-toggle");
    const panel = document.querySelector(".cal-week-panel:not([hidden])");
    const grid = panel ? panel.querySelector(".cal-week-grid") : null;

    if (!toggle || !grid) {
        return;
    }

    const days = [...grid.querySelectorAll(".cal-day[data-date]")];
    const today = formatDateKey(new Date());

    // Only collapse when the week is current: if every date is in the past,
    // hiding them would leave an empty grid on an old sample week.
    if (!days.some((day) => day.dataset.date >= today)) {
        return;
    }

    const pastDays = days.filter((day) => day.dataset.date < today);

    if (!pastDays.length) {
        return;
    }

    pastDays.forEach((day) => day.classList.add("is-past"));
    grid.classList.add("past-collapsed");

    const label = (expanded) => {
        if (expanded) {
            return "Hide earlier this week";
        }
        return `Show earlier this week (${pastDays.length} ${pastDays.length === 1 ? "day" : "days"})`;
    };

    toggle.hidden = false;
    toggle.textContent = label(false);
    toggle.addEventListener("click", () => {
        const collapsed = grid.classList.toggle("past-collapsed");
        toggle.setAttribute("aria-expanded", String(!collapsed));
        toggle.textContent = label(!collapsed);
    });
}

initializeQueuedWeeks();
initializeNextServiceQueue();
initializeTimetable();
initializePastDaysCollapse();
initializeServiceDialog();
