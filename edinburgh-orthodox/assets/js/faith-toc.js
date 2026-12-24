// Keep the "On this page" index open on desktop and collapsed on small screens,
// where it would otherwise push the page introduction below the fold.
function syncFaithToc() {
    const toc = document.querySelector(".page-toc-details");

    if (!(toc instanceof HTMLDetailsElement)) {
        return;
    }

    const media = window.matchMedia("(max-width: 900px)");
    const sync = () => {
        toc.open = !media.matches;
    };

    sync();
    media.addEventListener("change", sync);
}

function trackActiveFaithTocSection() {
    const links = [...document.querySelectorAll('.page-toc a[href^="#"]')];
    const targets = links
        .map((link) => ({ link, target: document.querySelector(link.hash) }))
        .filter(({ target }) => target);

    if (!targets.length) {
        return;
    }

    let queued = false;

    const update = () => {
        let current = targets[0];

        for (const item of targets) {
            if (item.target.getBoundingClientRect().top <= 120) {
                current = item;
            }
        }

        for (const { link, target } of targets) {
            const active = link === current.link;
            link.classList.toggle("is-active", active);

            if (active) {
                link.setAttribute("aria-current", "location");
            } else {
                link.removeAttribute("aria-current");
            }
        }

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
}

syncFaithToc();
trackActiveFaithTocSection();
