function eventDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function initializeEventExpiry() {
    const events = [...document.querySelectorAll(".event[data-event-end]")];

    if (!events.length) {
        return;
    }

    const today = eventDateKey(new Date());

    events.forEach((event) => {
        if (!(event.dataset.eventEnd < today)) {
            return;
        }

        event.classList.add("is-past");

        // The permanent week page keeps past events for the record, so add a
        // readable status there; the homepage hides them with CSS.
        if (!event.querySelector(".event-status")) {
            const status = document.createElement("p");
            status.className = "event-status";
            status.textContent = "Past event";
            event.prepend(status);
        }
    });

    // When every event in a homepage notice section has passed, hide the
    // whole "Upcoming events" card rather than leaving an empty panel.
    document.querySelectorAll(".notice-sections").forEach((grid) => {
        const sectionEvents = [...grid.querySelectorAll(".event")];

        if (!sectionEvents.length || sectionEvents.some((event) => !event.classList.contains("is-past"))) {
            return;
        }

        const upcomingSection = [...grid.querySelectorAll(".notice-section")].find((section) => section.querySelector(".event"));

        if (upcomingSection) {
            upcomingSection.hidden = true;
        }

        grid.classList.add("no-events");
    });
}

initializeEventExpiry();
