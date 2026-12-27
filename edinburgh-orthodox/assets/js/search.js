import MiniSearch from "./vendor/minisearch.js";

// Prototype site search backed by MiniSearch. Documents are generated at build
// time by scripts/build-search-documents.mjs; the index is built in the browser
// on first intent (search button focus or modal open) and cached for the visit.
const SEARCH_OPTIONS = {
    idField: "url",
    fields: ["title", "section", "heading", "text"],
    storeFields: ["title", "url", "pageUrl", "section", "heading"],
    searchOptions: {
        // Section headings usually describe the exact content a visitor wants,
        // so they rank slightly above the page title.
        boost: { heading: 4, title: 3, section: 2 },
        prefix: true,
        fuzzy: (term) => (term.length >= 4 ? 0.25 : false),
        combineWith: "AND",
    },
};

// First try exact and prefix matches so a valid word like "communion" does not
// also pull in fuzzy matches for "community". Only when there are no exact
// matches fall back to fuzzy correction for typos such as "chruch".
const EXACT_OPTIONS = { ...SEARCH_OPTIONS.searchOptions, fuzzy: false };

const state = {
    modal: null,
    trigger: null,
    input: null,
    results: null,
    status: null,
    suggestion: null,
    index: null,
    docsById: new Map(),
    loading: null,
    resultsData: [],
    activeIndex: -1,
    debounceTimer: 0,
    indexUrl: "/search-documents.json",
};

const DEFAULT_STATUS = "Type to search services, news, announcements and more.";

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function trimExcerpt(text, terms) {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return "";

    const lower = clean.toLowerCase();
    let hit = -1;

    for (const term of terms) {
        const at = lower.indexOf(String(term).toLowerCase());
        if (at !== -1 && (hit === -1 || at < hit)) hit = at;
    }

    let start = hit === -1 ? 0 : Math.max(0, hit - 80);
    let end = hit === -1 ? Math.min(clean.length, 240) : Math.min(clean.length, hit + 180);

    if (start > 0) {
        const nextSpace = clean.indexOf(" ", start);
        if (nextSpace !== -1 && nextSpace < (hit === -1 ? end : hit)) start = nextSpace + 1;
    }
    if (end < clean.length) {
        const previousSpace = clean.lastIndexOf(" ", end);
        if (previousSpace > start) end = previousSpace;
    }

    return `${start > 0 ? "… " : ""}${clean.slice(start, end)}${end < clean.length ? " …" : ""}`;
}

function appendHighlighted(container, text, terms) {
    const cleanTerms = [...new Set((terms || []).filter(Boolean).map(String))]
        .sort((a, b) => b.length - a.length);

    if (!text) {
        container.textContent = "";
        return;
    }
    if (!cleanTerms.length) {
        container.textContent = text;
        return;
    }

    const pattern = new RegExp(`(${cleanTerms.map(escapeRegExp).join("|")})`, "gi");
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            container.append(document.createTextNode(text.slice(lastIndex, match.index)));
        }
        const mark = document.createElement("mark");
        mark.textContent = match[0];
        container.append(mark);
        lastIndex = match.index + match[0].length;
        if (match[0].length === 0) pattern.lastIndex += 1;
    }

    if (lastIndex < text.length) {
        container.append(document.createTextNode(text.slice(lastIndex)));
    }
}

function hideSuggestion() {
    if (state.suggestion) {
        state.suggestion.hidden = true;
        state.suggestion.replaceChildren();
    }
}

function resetResults() {
    state.resultsData = [];
    state.activeIndex = -1;
    state.results.replaceChildren();
    state.results.hidden = true;
    state.input.setAttribute("aria-expanded", "false");
    state.input.removeAttribute("aria-activedescendant");
    state.status.textContent = DEFAULT_STATUS;
    hideSuggestion();
}

function setActive(index) {
    if (!state.resultsData.length) return;

    state.activeIndex = Math.max(0, Math.min(state.resultsData.length - 1, index));
    const links = state.results.querySelectorAll(".search-result");

    links.forEach((link, i) => {
        const active = i === state.activeIndex;
        link.classList.toggle("is-active", active);
        link.setAttribute("aria-selected", active ? "true" : "false");
        if (active) link.scrollIntoView({ block: "nearest" });
    });

    state.input.setAttribute("aria-activedescendant", `search-result-${state.activeIndex}`);
}

// Sections are indexed separately so a result can link to the matching
// heading, but visitors should still see one result per page. MiniSearch
// returns chunks in score order, so keep the best-scoring section for each page.
function groupResults(results) {
    const seen = new Set();
    const grouped = [];

    for (const result of results) {
        const doc = state.docsById.get(result.id) || {};
        const pageKey = doc.pageUrl || doc.url || result.pageUrl || result.url || result.id;
        if (seen.has(pageKey)) continue;
        seen.add(pageKey);
        grouped.push(result);
    }

    return grouped;
}

function showSuggestion(query, index) {
    let suggestion = "";
    try {
        suggestion = index.autoSuggest(query, { fuzzy: 0.25, prefix: true, combineWith: "AND" })?.[0]?.suggestion || "";
    } catch {
        suggestion = "";
    }

    if (!suggestion || suggestion.toLowerCase() === query.toLowerCase()) return;

    state.suggestion.hidden = false;
    state.suggestion.replaceChildren(document.createTextNode("Did you mean "));
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-suggestion-button";
    button.textContent = suggestion;
    button.addEventListener("click", () => {
        state.input.value = suggestion;
        state.input.dispatchEvent(new Event("input", { bubbles: true }));
        state.input.focus();
    });
    state.suggestion.append(button, document.createTextNode("?"));
}

function renderResults(query, results, approximate = false) {
    state.resultsData = results;
    state.activeIndex = results.length ? 0 : -1;
    state.results.replaceChildren();
    hideSuggestion();

    if (!results.length) {
        state.status.textContent = `No results for “${query}”. Try another word or check the spelling.`;
        state.results.hidden = true;
        state.input.setAttribute("aria-expanded", "false");
        state.input.removeAttribute("aria-activedescendant");
        if (state.index) showSuggestion(query, state.index);
        return;
    }

    state.status.textContent = approximate
        ? `No exact matches for “${query}”. Showing approximate results.`
        : `${results.length} result${results.length === 1 ? "" : "s"} for “${query}”`;
    state.results.hidden = false;
    state.input.setAttribute("aria-expanded", "true");

    const fragment = document.createDocumentFragment();

    results.forEach((result, i) => {
        const doc = state.docsById.get(result.id) || {};
        const pageTitle = doc.title || result.title || "Untitled";
        const heading = doc.heading || result.heading || "";
        const title = heading && heading.toLowerCase() !== pageTitle.toLowerCase() ? heading : pageTitle;
        const section = doc.section || result.section || "";
        const text = doc.text || "";
        const href = doc.url || result.url || "/";

        const item = document.createElement("li");
        item.className = "search-result-item";
        item.setAttribute("role", "presentation");

        const link = document.createElement("a");
        link.className = "search-result";
        link.id = `search-result-${i}`;
        link.href = href;
        link.setAttribute("role", "option");
        link.setAttribute("aria-selected", i === state.activeIndex ? "true" : "false");
        if (i === state.activeIndex) link.classList.add("is-active");

        if (section && section.toLowerCase() !== title.toLowerCase() && section.toLowerCase() !== "home") {
            const label = document.createElement("span");
            label.className = "search-result-section";
            label.textContent = section;
            link.append(label);
        }

        const titleEl = document.createElement("span");
        titleEl.className = "search-result-title";
        appendHighlighted(titleEl, title, result.terms);
        link.append(titleEl);

        const excerpt = document.createElement("p");
        excerpt.className = "search-result-excerpt";
        appendHighlighted(excerpt, trimExcerpt(text, result.terms), result.terms);
        link.append(excerpt);

        link.addEventListener("mouseenter", () => setActive(i));
        link.addEventListener("click", () => modal.close());

        item.append(link);
        fragment.append(item);
    });

    state.results.append(fragment);
    setActive(0);
}

function runSearch() {
    state.debounceTimer = 0;
    const query = state.input.value.trim();

    if (!query) {
        resetResults();
        return;
    }

    if (!state.index) {
        state.status.textContent = "Loading search…";
        warmIndex()
            .then(() => {
                if (state.input.value.trim()) runSearch();
            })
            .catch(showLoadError);
        return;
    }

    let results = [];
    let approximate = false;
    try {
        results = state.index.search(query, EXACT_OPTIONS);
        if (!results.length) {
            results = state.index.search(query, SEARCH_OPTIONS.searchOptions);
            approximate = results.length > 0;
        }
        results = groupResults(results);
    } catch {
        results = [];
    }
    renderResults(query, results, approximate);
}

function queueSearch() {
    window.clearTimeout(state.debounceTimer);
    const query = state.input.value.trim();

    if (!query) {
        resetResults();
        return;
    }

    if (!state.index) {
        state.status.textContent = "Loading search…";
        warmIndex()
            .then(() => {
                if (state.input.value.trim()) runSearch();
            })
            .catch(showLoadError);
        return;
    }

    state.debounceTimer = window.setTimeout(runSearch, 70);
}

function showLoadError() {
    state.status.textContent = "Search is unavailable right now. Please try again later.";
    state.results.hidden = true;
    hideSuggestion();
}

async function warmIndex() {
    if (state.index) return state.index;
    if (!state.loading) {
        state.loading = fetch(state.indexUrl)
            .then((response) => {
                if (!response.ok) throw new Error(`Search index failed: ${response.status}`);
                return response.json();
            })
            .then((documents) => {
                const index = new MiniSearch(SEARCH_OPTIONS);
                state.docsById = new Map(documents.map((doc) => [doc.url, doc]));
                index.addAll(documents);
                state.index = index;
                return index;
            })
            .catch((error) => {
                state.loading = null;
                throw error;
            });
    }
    return state.loading;
}

// When a search result links to a section, make sure the target is visible
// after page-level scripts (events.js reorders and hides events) have run.
// If the target itself was hidden, fall back to its notice card or the page.
function alignHashTarget() {
    if (!location.hash || location.hash.length < 2) return;

    let id;
    try {
        id = decodeURIComponent(location.hash.slice(1));
    } catch {
        return;
    }

    window.requestAnimationFrame(() => {
        const target = document.getElementById(id);
        if (!target) return;

        const rect = target.getBoundingClientRect();
        let element = target;
        if (rect.width === 0 && rect.height === 0) {
            element = target.closest(".notice-section, .notice-block");
            if (!element || element.getClientRects().length === 0) {
                element = target.closest("main");
            }
        }
        if (!element) return;

        const header = document.querySelector(".site-head");
        const offset = (header?.getBoundingClientRect().height || 0) + 16;
        window.scrollTo({ top: Math.max(0, window.scrollY + element.getBoundingClientRect().top - offset) });
    });
}

function openSearch() {
    if (!state.modal || !state.input) return;
    if (!state.modal.open) state.modal.showModal();
    state.input.focus();
    state.input.select();

    if (!state.index) {
        warmIndex()
            .then(() => {
                if (state.input.value.trim()) runSearch();
            })
            .catch(showLoadError);
    }
}

function initializeSearch() {
    const modal = document.querySelector(".search-modal");
    const trigger = document.querySelector(".search-trigger");
    const input = modal?.querySelector(".search-input");
    const results = modal?.querySelector(".search-results");
    const status = modal?.querySelector(".search-status");
    const suggestion = modal?.querySelector(".search-suggestion");
    const closeButton = modal?.querySelector(".search-close");

    if (!(modal instanceof HTMLDialogElement) || !(trigger instanceof HTMLButtonElement) || !(input instanceof HTMLInputElement) || !results || !status) {
        return;
    }

    state.modal = modal;
    state.trigger = trigger;
    state.input = input;
    state.results = results;
    state.status = status;
    state.suggestion = suggestion;
    state.indexUrl = modal.dataset.indexUrl || "/search-documents.json";

    trigger.addEventListener("click", openSearch);
    trigger.addEventListener("pointerenter", () => warmIndex().catch(() => {}), { once: true });
    trigger.addEventListener("focus", () => warmIndex().catch(() => {}), { once: true });

    closeButton?.addEventListener("click", () => modal.close());

    modal.addEventListener("click", (event) => {
        if (event.target === modal) modal.close();
    });

    // Escape inside a search input can be consumed by the browser to clear the
    // field instead of closing the dialog; close explicitly.
    modal.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            modal.close();
        }
    });

    input.addEventListener("input", queueSearch);

    input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown") {
            event.preventDefault();
            if (state.debounceTimer) {
                window.clearTimeout(state.debounceTimer);
                runSearch();
            }
            setActive(state.activeIndex + 1);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (state.debounceTimer) {
                window.clearTimeout(state.debounceTimer);
                runSearch();
            }
            setActive(state.activeIndex - 1);
        } else if (event.key === "Enter") {
            if (state.debounceTimer) {
                window.clearTimeout(state.debounceTimer);
                runSearch();
            }
            const active = state.results.querySelector(".search-result.is-active") || state.results.querySelector(".search-result");
            if (active) {
                event.preventDefault();
                active.click();
            }
        }
    });

    // Cmd/Ctrl+K opens search from anywhere on the page, except while typing
    // in another field.
    document.addEventListener("keydown", (event) => {
        if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "k") return;
        const active = document.activeElement;
        if (active instanceof HTMLElement && (active.matches("input, textarea, select") || active.isContentEditable)) return;
        event.preventDefault();
        openSearch();
    });

    alignHashTarget();
    window.addEventListener("hashchange", alignHashTarget);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeSearch, { once: true });
} else {
    initializeSearch();
}
