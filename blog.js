/* Journal: sorts the entries by date, adds the year signs, and runs the filter buttons.
   The entries themselves are plain HTML in blog.html. */

const list = document.getElementById('entries');
const filters = document.getElementById('filters');
const yearButtons = document.getElementById('year-buttons');
const sortButton = document.getElementById('sort-button');
const countText = document.getElementById('entry-count');
const emptyBox = document.getElementById('empty');

// What is picked right now. '' means "any".
let category = '';
let year = '';
let newestFirst = true;

// Category names come from the buttons: { trips: 'Trips', ... }
const labels = {};
filters.querySelectorAll('[data-category]').forEach(button => {
    labels[button.dataset.category] = button.textContent;
});

// Read every entry once. Dates look like "2027-01-31", so they sort as plain text.
const entries = [...list.querySelectorAll('.entry')].map(element => {
    const time = element.querySelector('time');
    const date = time ? time.getAttribute('datetime') || '' : '';
    const categories = (element.dataset.categories || '').split(/\s+/).filter(Boolean);
    return { element, date, year: date.slice(0, 4), categories };
});

// Newest first. Entries without a date count as upcoming, so they go before everything.
entries.sort((a, b) => {
    if (a.date === b.date) return 0;
    if (!a.date) return -1;
    if (!b.date) return 1;
    return a.date < b.date ? 1 : -1;
});

// Little category tags under each title
entries.forEach(entry => {
    const title = entry.element.querySelector('h3');
    if (!title || !entry.categories.length) return;
    const tags = document.createElement('ul');
    tags.className = 'tags';
    tags.setAttribute('aria-label', 'Categories');
    entry.categories.forEach(name => {
        const tag = document.createElement('li');
        tag.textContent = labels[name] || name;
        tags.append(tag);
    });
    title.after(tags);
});

// One button for each year that has an entry
new Set(entries.map(entry => entry.year).filter(Boolean)).forEach(y => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.year = y;
    button.textContent = y;
    yearButtons.append(button);
    yearButtons.hidden = false;
});

// Redraw the journal using the current category, year and order
function render() {
    list.querySelectorAll('.year').forEach(sign => sign.remove());

    const ordered = newestFirst ? entries : [...entries].reverse();
    let shown = 0;
    let lastSign = null;

    ordered.forEach(entry => {
        const match = (!category || entry.categories.includes(category)) && (!year || entry.year === year);
        entry.element.hidden = !match;
        if (match) {
            shown++;
            const signText = entry.year || 'Upcoming';
            if (signText !== lastSign) {
                const sign = document.createElement('h2');
                sign.className = 'year stone';
                sign.textContent = signText;
                list.append(sign);
                lastSign = signText;
            }
        }
        list.append(entry.element); // moves it into place
    });

    // Show which buttons are on. "All" is on when nothing else is.
    filters.querySelectorAll('button').forEach(button => {
        const on = button.dataset.year ? button.dataset.year === year
            : button.dataset.category ? button.dataset.category === category
            : !category && !year;
        button.setAttribute('aria-pressed', on);
    });

    const picked = [labels[category], year].filter((text, i) => (i ? year : category)).join(', ');
    countText.textContent = shown + (shown === 1 ? ' entry' : ' entries') + (picked ? ' in ' + picked : '');
    sortButton.textContent = 'Sort: ' + (newestFirst ? 'newest first' : 'oldest first');

    list.hidden = emptyBox.hidden = false;
    if (shown) {
        emptyBox.hidden = true;
    } else {
        list.hidden = true;
        document.getElementById('empty-text').textContent =
            picked ? 'Nothing written in ' + picked + ' yet. Check back soon!' : 'Nothing written yet. Check back soon!';
    }
}

function showAll() {
    category = '';
    year = '';
    render();
}

// If you were scrolled down, go back to the start of the results
function backToTop() {
    const start = list.hidden ? emptyBox : list;
    if (start.getBoundingClientRect().top < filters.offsetHeight) filters.parentElement.scrollIntoView();
}

filters.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.year) {
        year = button.dataset.year === year ? '' : button.dataset.year; // click again to turn off
    } else if (button.dataset.category) {
        category = button.dataset.category === category ? '' : button.dataset.category;
    } else {
        category = year = '';
    }
    render();
    backToTop();
});

sortButton.addEventListener('click', () => {
    newestFirst = !newestFirst;
    render();
});

document.getElementById('show-all').addEventListener('click', () => {
    showAll();
    filters.querySelector('button').focus(); // this button just disappeared, so move to "All"
});

// Links like blog.html#new-york-trip: show the entry even if a filter was hiding it
function openLinkedEntry() {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    const entry = target && target.closest('.entry');
    if (!entry) return;
    if (entry.hidden) showAll();
    target.scrollIntoView();
    linkedTarget = target;
}

// Photos above the linked entry can push it down as they load, so line it up
// again after each one, until the visitor scrolls or clicks for themselves.
let linkedTarget = null;
list.addEventListener('load', () => {
    if (linkedTarget) linkedTarget.scrollIntoView();
}, true);
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(type => {
    window.addEventListener(type, () => { linkedTarget = null; }, { passive: true });
});

window.addEventListener('hashchange', openLinkedEntry);
document.addEventListener('click', event => {
    // clicking the same link twice does not fire hashchange
    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash === location.hash) openLinkedEntry();
});

filters.hidden = false;
document.getElementById('journal-bar').hidden = false;
render();
openLinkedEntry();
