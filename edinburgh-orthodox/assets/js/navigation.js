function initializeNavigation() {
    const toggle = document.querySelector(".nav-toggle");
    const menu = document.querySelector(".mobile-menu");
    const closeButton = document.querySelector(".drawer-close");

    if (!(toggle instanceof HTMLButtonElement) || !(menu instanceof HTMLElement)) {
        return;
    }

    const closeDrawer = () => {
        menu.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
    };

    const openDrawer = () => {
        menu.classList.add("open");
        toggle.setAttribute("aria-expanded", "true");
    };

    toggle.addEventListener("click", () => {
        if (menu.classList.contains("open")) {
            closeDrawer();
        } else {
            openDrawer();
        }
    });

    closeButton?.addEventListener("click", closeDrawer);

    menu.addEventListener("click", (event) => {
        if (event.target === menu) {
            closeDrawer();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && menu.classList.contains("open")) {
            closeDrawer();
        }
    });
}

function initializeNavDropdowns() {
    const items = [...document.querySelectorAll(".nav-item.has-children")];

    if (!items.length) {
        return;
    }

    // Open state is driven by the .open class only. CSS :hover would re-open
    // the panel on page load when the pointer happens to rest over News or
    // Community, and :focus-within survives mouse clicks and back navigation.
    const openTimers = new Map();
    const closeTimers = new Map();

    const clearTimer = (timers, item) => {
        const timer = timers.get(item);

        if (timer) {
            window.clearTimeout(timer);
            timers.delete(item);
        }
    };

    const closeItem = (item) => {
        clearTimer(openTimers, item);
        clearTimer(closeTimers, item);
        item.classList.remove("open");
    };

    const closeAll = () => {
        items.forEach(closeItem);
    };

    const openItem = (item) => {
        items.forEach((other) => {
            if (other !== item) {
                closeItem(other);
            }
        });
        item.classList.add("open");
    };

    items.forEach((item) => {
        const link = item.querySelector(":scope > a");

        // On touch screens there is no hover, so the first tap opens the
        // panel; a second tap follows the parent link.
        if (link instanceof HTMLAnchorElement) {
            link.addEventListener("click", (event) => {
                if (!window.matchMedia("(hover: none)").matches) {
                    return;
                }

                if (!item.classList.contains("open")) {
                    event.preventDefault();
                    openItem(item);
                }
            });
        }

        // Desktop hover needs a real pointer movement inside the item, not
        // just CSS :hover matching a pointer left there by navigation. The
        // 90ms delay also stops panels flashing open as the pointer crosses
        // the bar, and pointermove covers a pointer already resting on the
        // item that then moves within it.
        const scheduleOpen = (event) => {
            if (event.pointerType !== "mouse") {
                return;
            }

            clearTimer(closeTimers, item);

            if (item.classList.contains("open") || openTimers.has(item)) {
                return;
            }

            openTimers.set(item, window.setTimeout(() => {
                openTimers.delete(item);
                openItem(item);
            }, 90));
        };

        item.addEventListener("pointerenter", scheduleOpen);
        item.addEventListener("pointermove", scheduleOpen);

        item.addEventListener("pointerleave", (event) => {
            if (event.pointerType !== "mouse") {
                return;
            }

            clearTimer(openTimers, item);
            clearTimer(closeTimers, item);
            closeTimers.set(item, window.setTimeout(() => {
                closeTimers.delete(item);
                item.classList.remove("open");
            }, 140));
        });

        // Close when following a link so bfcache can never restore an open panel.
        // Skip when the touch handler above only opened the panel (defaultPrevented).
        item.addEventListener("click", (event) => {
            if (event.defaultPrevented) {
                return;
            }

            if (event.target instanceof Element && event.target.closest("a")) {
                closeAll();
            }
        });
    });

    document.addEventListener("click", (event) => {
        if (!(event.target instanceof Element) || !event.target.closest(".nav-item.has-children")) {
            closeAll();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeAll();
        }
    });

    window.addEventListener("pageshow", closeAll);
}

function initializeHeaderScroll() {
    const header = document.querySelector(".site-head");

    if (!(header instanceof HTMLElement)) {
        return;
    }

    let queued = false;

    const update = () => {
        header.classList.toggle("is-scrolled", window.scrollY > 12);
        queued = false;
    };

    const onScroll = () => {
        if (queued) {
            return;
        }

        queued = true;
        window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });

    // Keep fragment links clear of the sticky header as its height changes.
    const syncOffset = () => {
        document.documentElement.style.setProperty("--header-height", `${header.offsetHeight}px`);
    };

    syncOffset();

    if ("ResizeObserver" in window) {
        new ResizeObserver(syncOffset).observe(header);
    } else {
        window.addEventListener("resize", syncOffset);
    }
}

// Pagefind hands focus back to the search button when the dialog closes. If the
// user closed it with Escape, the browser marks that programmatic focus as
// keyboard focus and draws the focus ring, which reads like a lingering
// selection. Suppress the ring for that state only; tabbing to the button still
// shows it.
function initializeSearchFocusReturn() {
    const modal = document.querySelector("pagefind-modal");
    const trigger = document.querySelector(".search-trigger");

    if (!(modal instanceof HTMLElement) || !(trigger instanceof HTMLElement)) {
        return;
    }

    const clear = () => trigger.classList.remove("is-focus-returned");

    const watchDialog = (dialog) => {
        // Escape closes the dialog and focus returns in the same task, so mark
        // the button before the browser paints the returned focus.
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && dialog.hasAttribute("open")) {
                trigger.classList.add("is-focus-returned");
            }
        }, true);

        const observer = new MutationObserver(() => {
            if (dialog.hasAttribute("open")) {
                clear();
                return;
            }

            // Other keyboard closes (the mobile close button) restore focus a
            // moment later, so re-check once the task finishes.
            window.setTimeout(() => {
                if (trigger.contains(document.activeElement)) {
                    trigger.classList.add("is-focus-returned");
                }
            }, 0);
        });

        observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    };

    const dialog = modal.querySelector("dialog");

    if (dialog) {
        watchDialog(dialog);
    } else {
        // The component adds its dialog after the script runs.
        const observer = new MutationObserver(() => {
            const added = modal.querySelector("dialog");

            if (added) {
                watchDialog(added);
                observer.disconnect();
            }
        });

        observer.observe(modal, { childList: true });
    }

    trigger.addEventListener("focusout", clear);
    document.addEventListener("pointerdown", clear, true);
}

initializeNavigation();
initializeNavDropdowns();
initializeHeaderScroll();
initializeSearchFocusReturn();
