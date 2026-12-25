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

initializeTimetable();
