function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();

    let copied = false;

    try {
        copied = document.execCommand("copy");
    } catch {
        copied = false;
    }

    area.remove();
    return copied;
}

async function copyText(text) {
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Fall through to the older selection-based method.
        }
    }

    return fallbackCopy(text);
}

function initializeAddressCopy() {
    const buttons = [...document.querySelectorAll(".copy-address")];
    const timers = new WeakMap();

    buttons.forEach((button) => {
        if (!(button instanceof HTMLButtonElement)) {
            return;
        }

        const originalLabel = button.textContent.trim();
        button.setAttribute("aria-live", "polite");

        button.addEventListener("click", async () => {
            const address = button.dataset.address?.trim();

            if (!address) {
                return;
            }

            const copied = await copyText(address);
            button.textContent = copied ? "Address copied" : "Copy failed";
            button.classList.toggle("is-copied", copied);

            const existingTimer = timers.get(button);

            if (existingTimer) {
                window.clearTimeout(existingTimer);
            }

            timers.set(
                button,
                window.setTimeout(() => {
                    button.textContent = originalLabel;
                    button.classList.remove("is-copied");
                }, 1800)
            );
        });
    });
}

initializeAddressCopy();
