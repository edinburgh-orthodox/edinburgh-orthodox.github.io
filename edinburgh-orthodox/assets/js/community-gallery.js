// Photo viewer for the Other Orthodox Communities page. Photos within one
// community are treated as a gallery so the visitor can step through them
// without leaving the profile.
function initializeCommunityGallery() {
    const dialog = document.querySelector(".photo-dialog");

    if (!(dialog instanceof HTMLDialogElement)) {
        return;
    }

    const image = dialog.querySelector("[data-photo-image]");
    const caption = dialog.querySelector("[data-photo-caption]");
    const counter = dialog.querySelector("[data-photo-counter]");
    const controls = dialog.querySelector(".photo-dialog-controls");
    const previous = dialog.querySelector("[data-photo-prev]");
    const next = dialog.querySelector("[data-photo-next]");

    let gallery = [];
    let index = 0;
    let opener = null;

    const render = () => {
        const photo = gallery[index];

        if (!photo) {
            return;
        }

        image.src = photo.dataset.photoSrc || "";
        image.alt = photo.dataset.photoAlt || "";
        caption.textContent = photo.dataset.photoCaption || "";
        counter.textContent = gallery.length > 1 ? `${index + 1} / ${gallery.length}` : "";
        controls.hidden = gallery.length <= 1;
    };

    const step = (direction) => {
        if (gallery.length <= 1) {
            return;
        }

        index = (index + direction + gallery.length) % gallery.length;
        render();
    };

    const open = (button, buttons) => {
        opener = button;
        gallery = buttons;
        index = Math.max(0, buttons.indexOf(button));
        render();

        if (typeof dialog.showModal === "function") {
            dialog.showModal();
        } else {
            dialog.setAttribute("open", "");
        }

        // Keep the initial focus ring off the close button until Tab reaches it.
        dialog.focus();
    };

    document.querySelectorAll(".community-photos").forEach((container) => {
        const buttons = [...container.querySelectorAll(".community-photo")];

        buttons.forEach((button) => {
            button.addEventListener("click", () => open(button, buttons));
        });
    });

    previous?.addEventListener("click", () => step(-1));
    next?.addEventListener("click", () => step(1));

    dialog.addEventListener("keydown", (event) => {
        if (!dialog.open) {
            return;
        }

        if (event.key === "ArrowLeft") {
            event.preventDefault();
            step(-1);
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            step(1);
        }
    });

    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });

    dialog.addEventListener("close", () => {
        if (opener instanceof HTMLElement && document.contains(opener)) {
            opener.focus();
        }
        opener = null;
    });
}

initializeCommunityGallery();
