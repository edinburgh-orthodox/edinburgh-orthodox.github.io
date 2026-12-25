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

    // Open state is driven by the .open class only. CSS :hover and
    // :focus-within reopened panels after navigation when the pointer happened
    // to rest over News or Community or when focus was restored. Hover opening
    // also requires real pointer movement, so synthetic pointer events after a
    // page load cannot open a panel.
    const openTimers = new Map();
    const closeTimers = new Map();
    const parentLinks = new Map();
    let lastPointerX = null;
    let lastPointerY = null;

    const setExpanded = (item, expanded) => {
        const link = parentLinks.get(item);

        if (link instanceof HTMLAnchorElement) {
            link.setAttribute("aria-expanded", expanded ? "true" : "false");
        }
    };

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
        setExpanded(item, false);
    };

    const closeAll = () => {
        items.forEach(closeItem);
    };

    const openItem = (item) => {
        clearTimer(openTimers, item);
        clearTimer(closeTimers, item);
        items.forEach((other) => {
            if (other !== item) {
                closeItem(other);
            }
        });
        item.classList.add("open");
        setExpanded(item, true);
    };

    const scheduleOpen = (item) => {
        clearTimer(closeTimers, item);

        if (item.classList.contains("open") || openTimers.has(item)) {
            return;
        }

        openTimers.set(item, window.setTimeout(() => {
            openTimers.delete(item);
            openItem(item);
        }, 90));
    };

    const resetPointerTracking = () => {
        lastPointerX = null;
        lastPointerY = null;
    };

    items.forEach((item) => {
        const link = item.querySelector(":scope > a");

        if (link instanceof HTMLAnchorElement) {
            parentLinks.set(item, link);
            link.setAttribute("aria-expanded", "false");

            // On touch screens there is no hover, so the first tap opens the
            // panel; a second tap follows the parent link.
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

        // Entering an item only cancels a pending close (for example when
        // moving from the link down into the panel). Opening requires the
        // document-level pointermove handler to see real movement.
        item.addEventListener("pointerenter", (event) => {
            if (event.pointerType === "mouse") {
                clearTimer(closeTimers, item);
            }
        });

        item.addEventListener("pointerleave", (event) => {
            if (event.pointerType !== "mouse") {
                return;
            }

            clearTimer(openTimers, item);
            clearTimer(closeTimers, item);
            closeTimers.set(item, window.setTimeout(() => {
                closeTimers.delete(item);
                closeItem(item);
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

        // Keyboard: focus alone does not open the panel. Arrow Down/Up on the
        // parent link opens it and enters the list; arrow keys then move
        // between children. Escape closes and returns focus to the parent.
        item.addEventListener("keydown", (event) => {
            const parentLink = parentLinks.get(item);
            const links = [...item.querySelectorAll(".nav-dropdown-list a")];

            if (event.key === "Escape") {
                if (item.classList.contains("open")) {
                    event.preventDefault();
                    closeItem(item);
                    parentLink?.focus();
                }
                return;
            }

            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
                return;
            }

            if (document.activeElement === parentLink) {
                if (!links.length) {
                    return;
                }

                event.preventDefault();
                openItem(item);
                const target = event.key === "ArrowDown" ? links[0] : links[links.length - 1];
                // The panel becomes visible on the next frame because of its
                // visibility transition; focusing sooner is a no-op.
                window.requestAnimationFrame(() => target?.focus());
                return;
            }

            const index = links.indexOf(document.activeElement);

            if (index === -1) {
                return;
            }

            event.preventDefault();
            const nextIndex = event.key === "ArrowDown"
                ? (index + 1) % links.length
                : (index - 1 + links.length) % links.length;
            links[nextIndex]?.focus();
        });

        // Tabbing or clicking out of the item closes its panel.
        item.addEventListener("focusout", (event) => {
            const next = event.relatedTarget;

            if (next instanceof Node && item.contains(next)) {
                return;
            }

            closeItem(item);
        });
    });

    // Track pointer position across the whole document. The first pointermove
    // after load (which can be synthetic when the page appears under a resting
    // cursor) only records a baseline; opening requires a later move of at
    // least 3px, and the 90ms delay stops panels flashing open while crossing
    // the bar.
    document.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") {
            return;
        }

        const dx = lastPointerX === null ? 0 : event.clientX - lastPointerX;
        const dy = lastPointerY === null ? 0 : event.clientY - lastPointerY;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;

        if (Math.hypot(dx, dy) < 3) {
            return;
        }

        const item = event.target instanceof Element ? event.target.closest(".nav-item.has-children") : null;

        if (item && items.includes(item)) {
            scheduleOpen(item);
        }
    }, { passive: true });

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

    const reset = () => {
        closeAll();
        resetPointerTracking();
    };

    window.addEventListener("pageshow", reset);
    window.addEventListener("pagehide", closeAll);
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

// The <html> element ships with .no-transitions so initial style changes on
// load cannot run through CSS transitions (WebKit briefly faded the hidden nav
// dropdowns and the header background into place). Re-enable transitions once
// the first frames have painted.
window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
        document.documentElement.classList.remove("no-transitions");
    });
});
