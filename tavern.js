/* Front page: login screen -> tavern. Text and photos are in content.js */
(() => {
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOADING_TIME = calm ? 500 : 1250;   // milliseconds the loading screen stays up

// Repeatable "random" so everything looks the same every visit
let seed = 7;
const rand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const pick = (list) => list[Math.floor(rand(0, list.length))];

/* ============================================================
   CHATBOX
   ============================================================ */
const heads = {};     // name -> little 3D portrait, filled in by buildWorld
let pages = [], page = 0;

function showPage() {
    if (page >= pages.length) {
        if (pages === DIALOGUE.howto || pages === DIALOGUE.howtoTouch) knowsHowTo(true);
        return showOptions();
    }
    const [who, text] = pages[page];
    $('options').hidden = true;
    $('speech').hidden = false;
    if (heads[who]) $('chathead').src = heads[who]; else $('chathead').removeAttribute('src');
    $('speaker').textContent = who;
    $('line').textContent = text;
    $('next').focus({ preventScroll: true });
}
// Has this visitor read the instructions? Remembered until they close the tab
let read = false;
function knowsHowTo(now) {
    try {   // some privacy settings block sessionStorage
        if (now) sessionStorage.setItem('knowsHowTo', 'yes');
        read = read || sessionStorage.getItem('knowsHowTo') === 'yes';
    } catch { /* then it's only remembered until the page changes */ }
    return read = read || !!now;
}
function showOptions() {
    $('speech').hidden = true;
    $('options').hidden = false;
    $('choices').replaceChildren();
    if (inVault) addChoice('Climb back up to the tavern', leaveVault);
    else {
        CHOICES.forEach((c) => addChoice(c.text, () => say(c.talk)));
        if (JOKES.length) addChoice('Tell me a joke', tellJoke);
    }
    $('choices').firstChild.focus({ preventScroll: true });
}
function say(name) { show(DIALOGUE[name]); }
function show(newPages) { pages = newPages; page = 0; showPage(); }

$('next').onclick = () => { page++; showPage(); };

// Goes through a list in random order, without repeats until all have been used
function shuffler(list) {
    let left = [];
    return () => {
        if (!left.length) left = [...list].sort(() => Math.random() - .5);
        return left.pop();
    };
}
const nextJoke = shuffler(JOKES);
function tellJoke() { show([nextJoke()].flat().map((line) => ['Jonathan', line])); }

function addChoice(text, action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = action;
    $('choices').append(b);
}

// Press 1, 2, 3 to pick an option, like in game
addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || $('options').hidden || $('gallery').open || $('item').open) return;
    const b = $('choices').children[e.key - 1];
    if (b) b.click();
});

/* ============================================================
   PHOTO GALLERY
   ============================================================ */
let photo = 0;
function openPhoto(i) {
    photo = (i + PHOTOS.length) % PHOTOS.length;
    $('photo').src = PHOTOS[photo].src;
    $('photo').alt = PHOTOS[photo].caption;
    $('caption').textContent = PHOTOS[photo].caption;
    if (!$('gallery').open) $('gallery').showModal();
}
$('prev-photo').onclick = () => openPhoto(photo - 1);
$('next-photo').onclick = () => openPhoto(photo + 1);
$('close-photo').onclick = () => $('gallery').close();
$('gallery').onclick = (e) => { if (e.target === $('gallery')) $('gallery').close(); };

/* ============================================================
   THINGS YOU CAN CLICK: THINKPAD, PC, JUKEBOX, BOOKSHELF
   ============================================================ */
// Makes an element: el('p', 'some text') or el('ul', [li, li, li])
function el(tag, inside) {
    const e = document.createElement(tag);
    e.append(...[inside].flat());
    return e;
}
function link(url, text, allowed) {
    if (!String(url).startsWith(allowed)) return text;
    const a = el('a', text);
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
}
function openItem(title, picture, body) {
    $('item-title').textContent = title;
    if (picture) $('item-picture').src = `./Images/ui/${picture}.png`; else $('item-picture').removeAttribute('src');
    $('item-body').replaceChildren(...body);
    if (!$('item').open) $('item').showModal();
}
$('close-item').onclick = () => $('item').close();
$('item').onclick = (e) => { if (e.target === $('item')) $('item').close(); };

// Steam and Spotify data, downloaded the first time it's needed. Gives {} if it isn't there
let liveData = null;
const getLive = () => liveData ||= fetch(LIVE_DATA_URL, { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

function openThinkPad() {
    openItem('ThinkPad', 'thinkpad', [el('p', "All I need is a ThinkPad, headphones, and I'm set."), el('p', 'Yes, the little red nub is the best part.')]);
}
// The PC's command line. The right Python greeting opens the secret vault
function terminal() {
    const screen = el('pre', PC_CODE), input = el('input', []), form = el('form', []);
    Object.assign(input, { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, maxLength: 80, enterKeyHint: 'go' });
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', 'Type a command');
    screen.setAttribute('aria-live', 'polite');
    form.className = 'terminal';
    form.append(screen, el('label', ['>>>', input]));
    form.onsubmit = (e) => {
        e.preventDefault();
        const typed = input.value.trim();
        if (!typed || input.disabled) return;
        const [answer, correct] = runCommand(typed);
        screen.append(`\n>>> ${typed}\n${answer}`);
        screen.scrollTop = screen.scrollHeight;
        input.value = '';
        if (correct) { input.disabled = true; setTimeout(enterVault, calm ? 600 : 1600); }
    };
    return form;
}
// Nothing typed here is ever really run, it's only compared
function runCommand(typed) {
    const t = typed.toLowerCase().replace(/[\u201c\u201d\u201e]/g, '"').replace(/[\u2018\u2019]/g, "'");   // phones type curly quotes
    const hello = `(["'])\\s*hello,?\\s*world\\s*[!.]*\\s*\\1`;
    if (new RegExp(`^print\\s*\\(\\s*${hello}\\s*\\)\\s*;?$`).test(t)) return ['hello world\n\nSomething rumbles under the floor...', true];
    if (new RegExp(`^print\\s+${hello}$`).test(t)) return ['An older snake spoke like that. The new one wants (parentheses).'];
    if (/^print\b.*hello/.test(t)) return ['SyntaxError: so close! Check your quotes and (parentheses).'];
    if (/console\.log|system\.out|printf|cout|echo|puts/.test(t)) return ["That's a fine language, but no snake speaks it."];
    if (/hello|world|\bhi\b/.test(t)) return ["A nice greeting, but not in the snake's tongue."];
    if (/^(help|\?|ls|dir)$/.test(t)) return ['No help here. Maybe someone in the tavern left a clue.'];
    return ['Nothing happens.'];
}

async function openPC() {
    const game = el('p', 'No game on currently.');
    openItem('My PC', 'pc', [terminal(), el('h3', 'Current game'), game]);
    $('item').querySelector('input').focus();
    const { games = [] } = await getLive();
    const g = games[0];   // most played in the last 2 weeks
    if (g) game.replaceChildren(link(g.url, g.name, 'https://store.steampowered.com/'), el('small', ` ${g.hours} hrs in the last 2 weeks`));
    else if (MY_GAMES.length) game.textContent = MY_GAMES[0];
}
async function openJukebox() {
    const status = el('p', 'Flipping through the records...');
    openItem('Jukebox', 'jukebox', [status]);
    const { tracks = [] } = await getLive();
    if (!status.isConnected) return;   // closed, or something else was opened meanwhile
    if (tracks.length) {
        $('item-body').replaceChildren(el('h3', 'What I have on repeat lately'),
            el('ol', tracks.map((t) => el('li', [link(t.url, t.name, 'https://open.spotify.com/'), ` by ${t.artists}`]))), el('small', 'From Spotify, last 4 weeks'));
    } else if (MY_MUSIC.length) {
        $('item-body').replaceChildren(el('h3', 'What I have on repeat lately'), el('ol', MY_MUSIC.map((m) => el('li', `${m.title} by ${m.artist}`))));
    } else status.textContent = 'No records in here yet. Check back soon!';
}
function openBooks() {
    const shelf = (title, books) => el('section', [el('h3', title), books.length
        ? el('ul', books.map((b) => el('li', b.author ? [b.title, el('small', ` by ${b.author}`)] : b.title)))
        : el('p', 'Nothing here yet.')]);
    const shelves = el('div', [shelf('Reading now', BOOKS.reading), shelf('Finished', BOOKS.read), shelf('Backlog', BOOKS.backlog)]);
    shelves.className = 'shelves';
    openItem('Bookshelf', null, [shelves]);
}

/* ============================================================
   RIGHT-CLICK MENU (hold your finger down on phones). Text is in menus.js
   ============================================================ */
const message = (text) => show([['', text]]);
const nextShout = shuffler(SHOUTS);
function talkToJonathan() {
    if (knowsHowTo()) showOptions(); else say('welcome');
    if (SHOUTS.length) world.shout(nextShout());
}

// Options that do more than show a message
function takeBook() {
    const all = [...BOOKS.reading, ...BOOKS.read, ...BOOKS.backlog];
    if (!all.length) return message('You reach for a book, but the shelf is still being stocked.');
    const b = all[Math.floor(Math.random() * all.length)];
    message(`You pull out "${b.title}"${b.author ? ` by ${b.author}` : ''}. You put it back carefully.`);
}
const SPECIAL = {
    jonathan: { ...(JOKES.length && { 'Tell-joke': tellJoke }), 'Wave-at': () => world.shout('*waves back*') },
    bookshelf: { 'Take-book': takeBook },
    thinkpad: { 'Inspect': openThinkPad },   // the close-up picture
    pc: { 'Type-on': openPC },               // the command line and current game
};

// All options for one thing: [[verb, what it does], ...]. The first one is also the normal click
function optionsFor(spot) {
    const { examine = 'Nothing interesting happens.', extra = {} } = MENUS[spot.menu] || {};
    const extras = Object.entries(extra).map(([verb, text]) => [verb, () => { const t = [text].flat(); message(t[Math.floor(Math.random() * t.length)]); }]);
    return [[spot.verb, spot.action], ...Object.entries(SPECIAL[spot.menu] || {}), ...extras, ['Examine', () => message(examine)]];
}
function openMenu(x, y, spot) {
    const title = document.createElement('p');
    title.textContent = 'Choose Option';
    const rows = [...(spot ? optionsFor(spot) : []), ['Cancel', () => {}]].map(([verb, action]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'menuitem');
        b.append(verb);
        if (spot && verb !== 'Cancel') { const n = document.createElement('b'); n.textContent = spot.name; n.className = spot.npc ? 'npc' : ''; b.append(' ', n); }
        b.onclick = () => { closeMenu(); action(); };
        return b;
    });
    $('menu').replaceChildren(title, ...rows);
    $('menu').hidden = false;
    // Centered under the cursor like in game, but always fully on screen
    const w = $('menu').offsetWidth, h = $('menu').offsetHeight;
    $('menu').style.left = Math.max(4, Math.min(x - w / 2, innerWidth - w - 4)) + 'px';
    $('menu').style.top = Math.max(4, Math.min(y, innerHeight - h - 4)) + 'px';
    rows[0].focus({ preventScroll: true });
}
// Closes it and gives the keyboard back to the chatbox
function closeMenu() {
    if ($('menu').hidden) return;
    $('menu').hidden = true;
    ($('options').hidden ? $('next') : $('choices').firstChild).focus({ preventScroll: true });
}
$('menu').oncontextmenu = (e) => e.preventDefault();
addEventListener('pointerdown', (e) => { if (!$('menu').contains(e.target)) closeMenu(); }, true);
addEventListener('resize', closeMenu);
addEventListener('pointermove', (e) => {   // closes when the mouse wanders off
    if ($('menu').hidden || e.pointerType === 'touch') return;
    const r = $('menu').getBoundingClientRect(), far = 30;
    if (e.clientX < r.left - far || e.clientX > r.right + far || e.clientY < r.top - far || e.clientY > r.bottom + far) closeMenu();
});
$('menu').onkeydown = (e) => {
    const rows = [...$('menu').querySelectorAll('button')], i = rows.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') rows[(i + 1) % rows.length].focus();
    else if (e.key === 'ArrowUp') rows[(i - 1 + rows.length) % rows.length].focus();
    else if (e.key === 'Escape' || e.key === 'Tab') closeMenu();
    else return;
    e.preventDefault();
};

/* ============================================================
   MOVING BETWEEN SCREENS
   ============================================================ */
let world = null;       // the 3D stuff; stays null if WebGL isn't available
let entering = false;

// The secret vault under the tavern
let inVault = false;
async function loadingScreen() {
    $('loading').classList.add('show', 'dark');
    await new Promise((done) => setTimeout(done, LOADING_TIME));
    $('loading').classList.remove('show', 'dark');
}
async function enterVault() {
    if (inVault || !$('item').open) return;   // they closed the PC in the meantime
    $('item').close();
    await loadingScreen();
    if (!document.body.classList.contains('in-tavern')) return;   // logged out meanwhile
    setVault(true);
    say('vault');
}
async function leaveVault() {
    await loadingScreen();
    setVault(false);
    if (document.body.classList.contains('in-tavern')) showOptions();
}
function setVault(yes) {
    inVault = yes;
    document.body.classList.toggle('in-vault', yes);
    if (world) world.goToRoom(yes ? 'vault' : 'tavern');
}

async function enterTavern(skipIntro) {
    if (entering) return;
    entering = true;
    document.body.classList.remove('at-title');
    if (!skipIntro) {
        $('loading').classList.add('show');
        await new Promise((done) => setTimeout(done, LOADING_TIME));
    }
    if (world) world.goInside();
    $('title-screen').hidden = true;
    $('tavern').inert = false;
    document.body.classList.add('in-tavern');
    $('loading').classList.remove('show');
    document.documentElement.classList.remove('skip-login');
    history.replaceState(null, '', '#tavern');   // so Back and refresh return to the tavern
    if (knowsHowTo()) showOptions();
    else say(matchMedia('(pointer: coarse)').matches ? 'howtoTouch' : 'howto');
}
function logOut() {
    closeMenu();
    setVault(false);
    if (world) world.goOutside();
    history.replaceState(null, '', location.pathname + location.search);   // drops the #tavern
    $('title-screen').hidden = false;
    $('tavern').inert = true;
    document.body.classList.remove('in-tavern');
    document.body.classList.add('at-title');
    entering = false;
    $('sign-in').focus();
}
$('sign-in').onclick = () => enterTavern(false);
$('sign-in').onkeydown = (e) => { if (e.repeat) e.preventDefault(); };   // holding Enter on Log Out shouldn't sign you back in
$('log-out').onclick = logOut;

/* ============================================================
   LOGIN SCREEN FIRE (the rest of the picture is in Images/login/)
   ============================================================ */
const FLAME_COLORS = [[122, 26, 14], [190, 48, 16], [232, 96, 20], [255, 150, 32], [255, 206, 66], [255, 243, 170]];
function startFlame(canvas) {
    const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(W, H);
    const heat = new Float32Array(W * (H + 2));   // two extra rows at the bottom are the hot coals
    function burn() {
        for (let x = 0; x < W; x++) {
            const side = Math.abs(x + .5 - W / 2) / (W * .42);   // 0 in the middle, 1 at the edge of the bowl
            heat[H * W + x] = heat[(H + 1) * W + x] = side < 1 && Math.random() < .62 ? 2 - side * 1.1 : 0;
        }
        // Every pixel is the average of the ones under it, a bit colder. That makes it rise and fade
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const under = (y + 1) * W + x;
            const sum = heat[under] + (x ? heat[under - 1] : 0) + (x < W - 1 ? heat[under + 1] : 0) + heat[Math.min(H + 1, y + 2) * W + x];
            heat[y * W + x] = Math.max(0, sum / 4 - Math.random() * .036);
        }
        // Blend between the colors, and let the cool edges fade out
        for (let i = 0; i < W * H; i++) {
            const h = Math.min(4.99, heat[i] * 5), low = FLAME_COLORS[Math.floor(h)], high = FLAME_COLORS[Math.floor(h) + 1];
            for (let k = 0; k < 3; k++) pixels.data[i * 4 + k] = low[k] + (high[k] - low[k]) * (h % 1);
            pixels.data[i * 4 + 3] = Math.max(0, Math.min(1, h * .9 - .1)) * 255;
        }
        ctx.putImageData(pixels, 0, 0);
    }
    for (let i = 0; i < 130; i++) burn();
    if (calm) return;   // reduced motion: keep a still flame
    setInterval(() => { if (!document.body.classList.contains('in-tavern')) burn(); }, 55);
}
document.querySelectorAll('.flame').forEach(startFlame);

try { world = buildWorld(); }
catch (err) { console.warn('The tavern room could not be built, showing the menu only.', err); }
// Graphics card gives up later? tavern.css shows a still picture of the room
$('game').addEventListener('webglcontextlost', () => document.body.classList.add('no-3d'));
$('game').addEventListener('webglcontextrestored', () => document.body.classList.remove('no-3d'));

// The Tavern tab on the other pages links to index.html#tavern: go straight in.
if (location.hash === '#tavern') enterTavern(true);

/* ============================================================
   3D WORLD
   ============================================================ */
function buildWorld() {
    const LINES = 500;   // height of the picture in pixels. Lower = chunkier
    // No 3D in this browser? renderer stays null and tavern.css shows a still picture of the
    // room instead. Everything else (clicking, labels, chat) works the same either way.
    let renderer = null;
    try {
        renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: false, alpha: true });
        renderer.setClearColor(0x000000, 0);
    } catch (err) { document.body.classList.add('no-3d'); }
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
    const animations = [];   // functions run every frame with the time in seconds
    const npcs = {};         // name -> { g, height }

    /* ---------- helpers for making low-poly shapes ---------- */
    const mats = {};
    const mat = (color) => mats[color] ||= new THREE.MeshLambertMaterial({ color, flatShading: true });
    function add(parent, geo, material, x = 0, y = 0, z = 0) {
        const m = new THREE.Mesh(geo, typeof material === 'object' ? material : mat(material));
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    }
    const box = (p, w, h, d, c, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
    const cyl = (p, top, bot, h, c, x, y, z, sides = 7) => add(p, new THREE.CylinderGeometry(top, bot, h, sides), c, x, y, z);
    const cone = (p, r, h, c, x, y, z, sides = 6) => add(p, new THREE.ConeGeometry(r, h, sides), c, x, y, z);
    const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

    const GREYS = ['#6b665d', '#625d55', '#736d63', '#5b574f'];
    const WOODS = ['#6d4e2c', '#654727', '#745431', '#5f4324'];
    const DARK_WOOD = '#4a331b', IRON = '#4b4d50', GOLD = '#c9a227';

    // Wall made of separate stone blocks. skip(x, y) leaves holes
    function stoneWall(p, x0, x1, rows, z, depth, w = 1.2, h = .7, skip = () => false) {
        for (let r = 0; r < rows; r++) for (let x = x0 - (r % 2) * w / 2; x < x1; x += w) {
            const a = Math.max(x, x0), b = Math.min(x + w, x1), y = r * h + h / 2;
            if (b - a > .05 && !skip((a + b) / 2, y)) box(p, b - a - .03, h - .03, depth + rand(0, .08), pick(GREYS), (a + b) / 2, y, z);
        }
    }

    /* ---------- pixel fire, for the fireplace ---------- */
    const FW = 28, FH = 40, heat = new Uint8Array(FW * FH);
    const fireCanvas = document.createElement('canvas'); fireCanvas.width = FW; fireCanvas.height = FH;
    const fireCtx = fireCanvas.getContext('2d'), firePixels = fireCtx.createImageData(FW, FH);
    const fireTexture = new THREE.CanvasTexture(fireCanvas);
    fireTexture.colorSpace = THREE.SRGBColorSpace;
    fireTexture.magFilter = THREE.NearestFilter; fireTexture.minFilter = THREE.NearestFilter; fireTexture.generateMipmaps = false;
    function burn() {
        for (let x = 0; x < FW; x++) heat[(FH - 1) * FW + x] = Math.abs(x - FW / 2) < FW * .36 ? 36 : 0;
        for (let y = 0; y < FH - 1; y++) for (let x = 0; x < FW; x++) {
            const from = Math.min(FW - 1, Math.max(0, x + Math.floor(Math.random() * 3) - 1));
            heat[y * FW + x] = Math.max(0, heat[(y + 1) * FW + from] - Math.floor(Math.random() * 2.9));
        }
        for (let i = 0; i < heat.length; i++) {
            const k = heat[i] / 36, o = i * 4;
            firePixels.data[o] = Math.min(255, 110 + k * 260);
            firePixels.data[o + 1] = Math.max(0, k * 330 - 90);
            firePixels.data[o + 2] = Math.max(0, k * 420 - 310);
            firePixels.data[o + 3] = heat[i] > 3 ? 255 : 0;
        }
        fireCtx.putImageData(firePixels, 0, 0);
        fireTexture.needsUpdate = true;
    }
    for (let i = 0; i < 60; i++) burn();
    let lastBurn = 0;
    animations.push((t) => { if (t - lastBurn > .05) { lastBurn = t; burn(); } });
    const fire = (p, w, h, x, y, z) => add(p, new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: fireTexture, alphaTest: .5 }), x, y + h / 2, z);

    /* ============================================================
       TAVERN, seen from above. x = left/right, z = back/front
       ============================================================ */
    seed = 1317513902;   // starting point for the random colors in the room
    const inside = new THREE.Scene();
    inside.background = new THREE.Color('#000000');
    inside.add(new THREE.HemisphereLight('#fff4de', '#6d6250', 2));
    const lamp = new THREE.DirectionalLight('#fff0d0', 1.3); lamp.position.set(-5, 9, 6); inside.add(lamp);

    // Mark something as clickable: "verb name".
    function hotspot(obj, verb, name, action, { npc = false, menu } = {}) {
        const spot = { verb, name, action, npc, menu };
        obj.traverse((o) => { o.userData.spot = spot; });
    }
    const goTo = (url) => () => { location.href = url; };
    const talk = (name) => () => say(name);

    // Floorboards, walls
    for (let row = 0; row < 14; row++) for (let x = -9 - (row % 3); x < 9; x += 3) {
        const a = Math.max(-9, x), b = Math.min(9, x + 3);
        if (b > a) box(inside, b - a - .03, .1, .77, pick(WOODS), (a + b) / 2, -.05, -5.1 + row * .8);
    }
    stoneWall(inside, -9.4, 9.4, 5, -5.8, .5, 1.2, .7);
    [-1, 1].forEach((s) => {
        const side = group(inside, s * 9.25, 0, 0); side.rotation.y = Math.PI / 2;
        stoneWall(side, -5.8, 5.8, 2, 0, .4, 1.2, .7);
        const front = group(inside, s * 5.3, 0, 5.9); stoneWall(front, -4.1, 4.1, 1, 0, .4, 1.2, .6);
    });
    [-9.1, -2.9, 2.6, 9.1].forEach((x) => box(inside, .35, 3.6, .5, DARK_WOOD, x, 1.8, -5.5));
    box(inside, 18.8, .25, .7, DARK_WOOD, 0, 3.6, -5.75);

    // Rug
    box(inside, 5, .04, 4, '#5e1712', 0, .02, 1.5); box(inside, 4.6, .05, 3.6, GOLD, 0, .025, 1.5); box(inside, 4.4, .06, 3.4, '#7a2018', 0, .03, 1.5);

    // Fireplace
    const hearth = group(inside, -5.1, 0, -5);
    [-1.2, 1.2].forEach((x) => { const p = group(hearth, x, 0, 0); stoneWall(p, -.35, .35, 3, 0, 1.1, .7, .7); });
    box(hearth, 3.3, .45, 1.3, '#736d63', 0, 2.3, 0); box(hearth, 1.8, 1.7, .8, '#625d55', 0, 3.3, -.3);
    box(hearth, 1.8, 2.1, .2, '#15110d', 0, 1.05, -.4);
    [-.15, .2].forEach((z) => { cyl(hearth, .14, .14, 1.3, DARK_WOOD, 0, .16, z, 6).rotation.z = Math.PI / 2; });
    fire(hearth, 1.4, 1.9, 0, .15, .1).rotation.x = -.35;
    hotspot(hearth, 'Warm-hands', 'Fireplace', talk('fire'), { menu: 'fireplace' });

    // Paintings: your real photos
    PHOTOS.forEach((p, i) => {
        const f = group(inside, -2.05 + i * 1.27, 2.1, -5.35); f.rotation.x = -.35;
        box(f, 1.14, 1.14, .1, GOLD, 0, 0, 0);
        const t = new THREE.TextureLoader().load(p.tiny); t.colorSpace = THREE.SRGBColorSpace;
        add(f, new THREE.PlaneGeometry(.94, .94), new THREE.MeshBasicMaterial({ map: t }), 0, 0, .06);
        hotspot(f, 'View', `Painting: ${p.caption}`, () => openPhoto(i), { menu: 'painting' });
    });

    /* ---------- JONATHAN, the host. Change his looks with these colors ---------- */
    const LOOK = {
        skin: '#e8bd94', cheek: '#dd9f7c', hair: '#1a1a22', hairMid: '#32333f', hairShine: '#565a70',
        top: '#1d1c22', sleeves: '#34333c', trousers: '#2b2a31', boots: '#131217',
        trim: GOLD, frames: '#0b0b0d', lens: '#f4f6f4', eyes: '#2a1a10',
    };
    // Box that gets narrower towards the bottom (or top). w and d are the sizes at the top
    const wedge = (p, w, bottom, h, d, c, x, y, z) => {
        const m = cyl(p, Math.SQRT1_2, Math.SQRT1_2 * bottom, h, c, x, y, z, 4);
        m.geometry.rotateY(Math.PI / 4); m.scale.set(w, 1, d);
        return m;
    };
    function buildJonathan(x, z) {
        const g = group(inside, x, 0, z); g.scale.setScalar(1.65);
        // Legs and boots
        [-1, 1].forEach((s) => {
            wedge(g, .25, .85, .46, .27, LOOK.trousers, s * .15, .36, 0);
            box(g, .27, .17, .38, LOOK.boots, s * .16, .085, .05); box(g, .28, .04, .3, LOOK.sleeves, s * .16, .18, .02);
        });
        // Black tunic with gold trim
        const body = group(g, 0, .56, 0);
        wedge(body, .56, 1.1, .2, .36, LOOK.top, 0, .05, 0); box(body, .63, .04, .41, LOOK.trim, 0, -.05, 0);
        wedge(body, .7, .78, .5, .4, LOOK.top, 0, .36, 0);
        box(body, .57, .08, .35, '#4a331b', 0, .15, 0); box(body, .13, .11, .05, LOOK.trim, 0, .15, .185);
        [-1, 1].forEach((s) => { box(body, .05, .26, .03, LOOK.trim, s * .07, .5, .19).rotation.z = s * -.5; });
        // Arms: charcoal sleeves, gold cuffs, bare hands
        const arms = [-1, 1].map((s) => {
            const a = group(g, s * .4, 1.08, 0);
            wedge(a, .24, .8, .44, .28, LOOK.sleeves, 0, -.16, 0);
            box(a, .22, .05, .25, LOOK.trim, 0, -.39, 0); box(a, .17, .17, .19, LOOK.skin, 0, -.49, .01);
            return a;
        });
        // Head: a bit too big on purpose, and tipped up towards the camera
        const head = group(g, 0, 1.17, 0);
        box(head, .22, .14, .2, LOOK.skin, 0, 0, 0);
        const skull = group(head, 0, .36, 0);
        wedge(skull, .7, .8, .62, .6, LOOK.skin, 0, 0, 0);
        [-1, 1].forEach((s) => box(skull, .08, .15, .13, LOOK.skin, s * .35, -.04, 0));
        // Face, laid on the front of the head
        const face = group(skull, 0, 0, .275); face.rotation.x = .1;
        const eyes = [-1, 1].map((s) => {
            box(face, .27, .23, .04, LOOK.frames, s * .155, .0, .02);
            box(face, .19, .15, .04, LOOK.lens, s * .155, .0, .03);
            box(face, .04, .05, .3, LOOK.frames, s * .31, .02, -.12);        // arm of the glasses
            const eye = group(face, s * .145, 0, .05);
            box(eye, .085, .12, .02, LOOK.eyes, 0, 0, 0); box(eye, .035, .04, .02, '#ffffff', .02, .03, .006);
            box(face, .1, .045, .02, LOOK.cheek, s * .2, -.155, .005);
            return eye;
        });
        box(face, .07, .04, .05, LOOK.frames, 0, .03, .02);
        box(face, .06, .07, .06, LOOK.skin, 0, -.08, .03);
        box(face, .13, .03, .02, '#8a4030', 0, -.205, .01); [-1, 1].forEach((s) => box(face, .03, .03, .02, '#8a4030', s * .075, -.18, .01));
        // Black hair: cap, back, sides
        wedge(skull, .74, 1.04, .2, .66, LOOK.hair, 0, .36, -.02);
        box(skull, .76, .5, .16, LOOK.hair, 0, .1, -.28);
        [-1, 1].forEach((s) => box(skull, .07, .2, .34, LOOK.hair, s * .36, .2, -.06));
        // Locks combed back over the top, with lighter strands so it doesn't look like one black block
        [[-.29, 'hairMid'], [-.145, 'hair'], [0, 'hairShine'], [.145, 'hairMid'], [.29, 'hair']].forEach(([hx, c], i) => {
            box(skull, .135, .09 + (i % 2) * .03, .6, LOOK[c], hx, .48, -.02).rotation.y = .12;
        });
        // Fringe swept to one side (x, y, tilt, color), pointed at the tips
        [[-.29, .27, -.35, 'hair'], [-.15, .28, -.4, 'hairMid'], [0, .3, -.45, 'hair'], [.14, .3, -.45, 'hairShine'], [.28, .29, -.3, 'hairMid']].forEach(([hx, hy, r, c], i) => {
            wedge(skull, .17, .35, .26, .09, LOOK[c], hx, hy, .315 + i * .004).rotation.z = r;
        });
        // Breathe, look around a little, blink
        animations.push((t) => {
            const b = Math.sin(t * 1.8);
            body.scale.y = 1 + b * .015; head.position.y = 1.17 + b * .01;
            head.rotation.set(-.46, Math.sin(t * .5) * .16, Math.sin(t * .8) * .03);
            arms.forEach((a, i) => { a.rotation.set(b * .05 * (i ? 1 : -1), 0, (i ? 1 : -1) * (.2 + b * .02)); });
            const shut = t % 4 > 3.85; eyes.forEach((e) => { e.scale.y = shut ? .15 : 1; });
        });
        npcs.Jonathan = { g, height: 4.3 };
        return g;
    }

    // Bar and bottles
    const bar = group(inside, 5.8, 0, -3.6);
    for (let i = 0; i < 9; i++) box(bar, .58, 1.1, .8, pick(WOODS), -2.4 + i * .6, .55, 1.1);
    box(bar, 5.8, .16, 1.1, '#7d5c36', 0, 1.18, 1.1);
    [1.7, 2.6].forEach((y, row) => {
        box(bar, 5, .1, .5, DARK_WOOD, 0, y, -1.65);
        for (let i = 0; i < 9; i++) {
            const c = ['#3d6b3a', '#7a2018', '#35568a', '#a08a3a', '#5b3a70'][(i * 3 + row) % 5], bx = -2.2 + i * .55;
            cyl(bar, .12, .14, .38, c, bx, y + .24, -1.6, 6); cyl(bar, .045, .05, .2, c, bx, y + .5, -1.6, 5);
        }
    });
    const mug = (p, x, y, z) => { cyl(p, .13, .13, .28, '#8c8d8e', x, y, z, 7); cyl(p, .12, .12, .05, '#e9dfc0', x, y + .15, z, 7); };
    [-2.4, -2, 2.4].forEach((x) => mug(bar, x, 1.4, 1.1));
    // Candles on the bar, stools in front of it
    const candle = (p, x, y, z) => { cyl(p, .07, .08, .28, '#e9dfc0', x, y, z, 6); cone(p, .06, .18, new THREE.MeshBasicMaterial({ color: '#ffc83a' }), x, y + .24, z, 4); };
    candle(bar, -1.45, 1.4, 1.1); candle(bar, 1.9, 1.4, 1.1);

    // Invisible box around small things, so they are easy to click
    const clickArea = (p, w, h, d, y) => add(p, new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }), 0, y, 0);
    const useText = (menu) => () => show([MENUS[menu].use].flat().map((line) => ['', line]));

    // Cheesy potato casserole, with a scoop missing
    const casserole = group(bar, -.4, 1.26, 1.1);
    box(casserole, 1.2, .2, .74, '#35568a', 0, .1, 0); [-1, 1].forEach((s) => box(casserole, .14, .07, .34, '#35568a', s * .66, .15, 0));
    box(casserole, 1.08, .06, .62, '#f2b632', 0, .2, 0); box(casserole, .3, .07, .26, '#fbe9a8', .37, .2, .17);
    [[-.4, -.15, '#d98a1c'], [-.1, .12, '#ffd560'], [.14, -.17, '#d98a1c'], [-.36, .16, '#ffd560'], [.4, -.16, '#ffd560'], [-.14, -.12, '#c4741a'], [.08, .2, '#d98a1c']].forEach(([x, z, c]) => box(casserole, .17, .05, .13, c, x, .235, z));
    [[-.26, .02], [.02, -.02], [.26, -.06], [-.46, .03]].forEach(([x, z]) => box(casserole, .05, .04, .05, '#3f8a3a', x, .26, z));
    clickArea(casserole, 1.4, .5, .9, .25);
    hotspot(casserole, 'Taste', 'Cheesy potato casserole', useText('casserole'), { menu: 'casserole' });

    // Diet Coke: silver cans with a red band
    const cans = group(bar, 1, 1.26, 1.1);
    [[-.2, -.08], [.2, -.08], [0, .16]].forEach(([x, z]) => {
        cyl(cans, .13, .13, .4, '#d5d8dc', x, .21, z, 10); cyl(cans, .134, .134, .13, '#c8171e', x, .22, z, 10);
        cyl(cans, .1, .13, .04, '#a9adb3', x, .43, z, 10); box(cans, .05, .02, .08, '#6d7177', x, .455, z);
    });
    clickArea(cans, .75, .6, .6, .28);
    hotspot(cans, 'Drink', 'Diet Coke', useText('dietcoke'), { menu: 'dietcoke' });
    [-2, -.5, 1].forEach((x) => {
        const s = group(bar, x, 0, 2.35);
        cyl(s, .36, .32, .12, '#745431', 0, .72, 0, 8); cyl(s, .09, .2, .68, DARK_WOOD, 0, .34, 0, 6);
    });

    const barrel = (x, z) => {
        cyl(inside, .42, .5, .55, '#6d4e2c', x, .82, z, 8); cyl(inside, .5, .42, .55, '#654727', x, .28, z, 8);
        [.2, .9].forEach((y) => cyl(inside, .49, .49, .09, IRON, x, y, z, 8));
    };
    barrel(8.4, -.9); barrel(8.4, .2); barrel(-8.4, 4.7); barrel(-7.3, 4.9);

    // Tables
    const table = (x, z) => {   // gives back the table, so things can go on top (y = 1.06)
        const g = group(inside, x, 0, z);
        for (let i = 0; i < 4; i++) box(g, .48, .12, 1.5, WOODS[i], -.75 + i * .5, 1, 0);
        [-.8, .8].forEach((a) => [-.55, .55].forEach((b) => box(g, .14, .95, .14, DARK_WOOD, a, .47, b)));
        [-1.25, 1.25].forEach((b) => { box(g, 1.8, .1, .42, '#6d4e2c', 0, .55, b); [-.7, .7].forEach((a) => box(g, .12, .52, .3, DARK_WOOD, a, .26, b)); });
        return g;
    };

    // Pixel drawings for screens and the keyboard
    function picture(w, h, draw) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        draw(c.getContext('2d'));
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
        return t;
    }
    // Lines of "code" as little colored bars: [indent, length, color, length, color...]
    const CODE = [[0, 9, '#c792ea', 14, '#82aaff'], [4, 6, '#f78c6c', 12, '#d6deeb'], [4, 16, '#addb67'], [8, 8, '#82aaff', 9, '#ecc48d'], [8, 18, '#637777'],
        [4, 4, '#c792ea', 10, '#d6deeb'], [0, 3, '#d6deeb'], [0, 8, '#c792ea', 11, '#82aaff'], [4, 14, '#addb67', 6, '#f78c6c'], [4, 10, '#82aaff'], [0, 3, '#d6deeb']];
    function drawCode(g, w, h, letters) {
        g.fillStyle = '#0d1420'; g.fillRect(0, 0, w, h);
        CODE.forEach(([indent, ...parts], row) => {
            let x = 4 + indent * 1.5;
            for (let i = 0; i < parts.length; i += 2) {
                const n = Math.min(parts[i] * 1.5, letters); letters -= n;
                g.fillStyle = parts[i + 1]; if (n > 0) g.fillRect(x, 4 + row * 5, n, 3);
                x += parts[i] * 1.5 + 3;
            }
        });
    }

    // THINKPAD on the left table: black, red nub, red stripes on the buttons
    const laptopTable = table(-4, 1.9); laptopTable.rotation.y = -Math.PI / 2;   // screen faces the west (left) wall
    const laptop = group(laptopTable, 0, 1.06, .12);
    {
        box(laptop, 1.9, .1, 1.25, '#1b1b1d', 0, .05, 0);
        const deck = add(laptop, new THREE.PlaneGeometry(1.86, 1.21), new THREE.MeshBasicMaterial({ map: picture(76, 50, (g) => {
            g.fillStyle = '#29292c'; g.fillRect(0, 0, 76, 50);
            g.fillStyle = '#0e0e10'; g.fillRect(4, 2, 68, 27);
            for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) { g.fillStyle = r === 4 && k > 3 && k < 9 ? '#4a4a50' : '#3f3f45'; g.fillRect(5 + k * 5 + (r % 2), 3 + r * 5, r === 4 && k > 3 && k < 9 ? 5 : 4, 4); }
            g.fillStyle = '#37373b'; g.fillRect(24, 31, 28, 4); g.fillStyle = '#1a1a1c'; g.fillRect(33, 31, 1, 4); g.fillRect(42, 31, 1, 4);
            g.fillStyle = '#e0261c'; g.fillRect(24, 34, 9, 1); g.fillRect(43, 34, 9, 1);
            g.fillStyle = '#1f1f22'; g.fillRect(24, 36, 28, 12);
            g.fillStyle = '#c9c9cc'; for (let i = 0; i < 11; i++) g.fillRect(60 + i, 44 - Math.floor(i / 3), 1, 2);
            g.fillStyle = '#e0261c'; g.fillRect(65, 40, 1, 1);
        }) }), 0, .102, 0);
        deck.rotation.x = -Math.PI / 2;
        // The famous red nub
        cyl(laptop, .07, .09, .05, '#7d120c', 0, .125, -.22, 8);
        cyl(laptop, .085, .065, .06, new THREE.MeshBasicMaterial({ color: '#ff2415' }), 0, .17, -.22, 8);
        const lid = group(laptop, 0, .1, -.62); lid.rotation.x = -.42;
        box(lid, 1.9, 1.25, .07, '#1b1b1d', 0, .62, 0);
        add(lid, new THREE.PlaneGeometry(1.66, .96), new THREE.MeshBasicMaterial({ map: picture(80, 46, (g) => {
            g.fillStyle = '#0b0f0c'; g.fillRect(0, 0, 80, 46);
            [[4, 22], [4, 40], [4, 31], [4, 12], [4, 48], [4, 26]].forEach(([x, n], i) => { g.fillStyle = i % 3 ? '#9fb3a4' : '#5fe06f'; g.fillRect(x, 4 + i * 6, n, 3); });
            g.fillStyle = '#5fe06f'; g.fillRect(4, 40, 4, 4);
        }) }), 0, .66, .037);
        box(lid, .06, .03, .01, '#5a5a60', 0, 1.19, .04);
    }
    hotspot(laptop, 'Use', 'ThinkPad', useText('thinkpad'), { menu: 'thinkpad' });

    // PC AND MONITOR on the right table, typing code
    const pc = group(table(4, 2.9), 0, 1.06, 0);
    {
        const typed = document.createElement('canvas'); typed.width = 96; typed.height = 60;
        const ctx = typed.getContext('2d'), screen = new THREE.CanvasTexture(typed);
        screen.colorSpace = THREE.SRGBColorSpace; screen.magFilter = screen.minFilter = THREE.NearestFilter; screen.generateMipmaps = false;
        const total = CODE.reduce((n, [, ...p]) => n + p.filter((x) => x > 0).reduce((a, b) => a + b * 1.5, 0), 0);
        let last = -1;
        animations.push((t) => {
            const letters = t ? Math.floor((t * 14) % (total + 60)) : total;   // pauses a moment when the code is done
            if (letters !== last) { last = letters; drawCode(ctx, 96, 60, letters); screen.needsUpdate = true; }
        });
        const monitor = group(pc, -.2, 0, -.35);
        cyl(monitor, .3, .34, .06, '#232326', 0, .03, 0, 8); box(monitor, .12, .4, .1, '#232326', 0, .2, -.06);
        const panel = group(monitor, 0, .32, 0); panel.rotation.x = -.35;
        box(panel, 1.75, 1.12, .1, '#18181a', 0, .56, 0);
        add(panel, new THREE.PlaneGeometry(1.6, .97), new THREE.MeshBasicMaterial({ map: screen }), 0, .57, .055);
        const tower = group(pc, 1.02, 0, -.2);
        box(tower, .42, 1.05, .9, '#18181a', 0, .52, 0); box(tower, .3, .9, .02, '#2b2b30', 0, .52, .455);
        ['#ff3bd0', '#3bd0ff'].forEach((c, i) => {
            const fan = cyl(tower, .12, .12, .03, new THREE.MeshBasicMaterial({ color: c }), 0, .72 - i * .36, .47, 8); fan.rotation.x = Math.PI / 2;
            cyl(tower, .07, .07, .04, '#18181a', 0, .72 - i * .36, .475, 8).rotation.x = Math.PI / 2;
        });
        box(pc, 1.15, .06, .36, '#26262a', -.25, .03, .42);
        for (let r = 0; r < 3; r++) box(pc, 1.05, .03, .07, '#4b4b52', -.25, .07, .32 + r * .1);
        box(pc, .15, .07, .23, '#26262a', .58, .035, .44);
    }
    hotspot(pc, 'Use', 'PC', useText('pc'), { menu: 'pc' });

    // JUKEBOX in the front right corner. It doesn't play anything, it just looks cool
    const jukebox = group(inside, 8.5, 0, 4.6); jukebox.rotation.y = -Math.PI / 2;   // back flat against the east wall, facing Jonathan
    {
        const lit = (c) => new THREE.MeshBasicMaterial({ color: c });
        box(jukebox, 1.6, 1.5, .8, '#4a1c14', 0, .75, 0);
        cyl(jukebox, .8, .8, .8, '#4a1c14', 0, 1.5, 0, 14).rotation.x = Math.PI / 2;
        [['#ff8a1f', .74], ['#ffd23a', .64], ['#e8453a', .54], ['#1a1210', .46]].forEach(([c, r], i) => {
            cyl(jukebox, r, r, .04, lit(c), 0, 1.5, .41 + i * .02, 14).rotation.x = Math.PI / 2;
            box(jukebox, r * 2, i < 3 ? 1.3 : .3, .04, lit(c), 0, i < 3 ? .85 : 1.35, .41 + i * .02);
        });
        const record = group(jukebox, 0, 1.52, .5);
        cyl(record, .34, .34, .03, '#0c0c0e', 0, 0, 0, 14).rotation.x = Math.PI / 2; cyl(record, .13, .13, .04, lit('#2ec4b6'), 0, 0, .01, 10).rotation.x = Math.PI / 2;
        box(record, .05, .05, .05, lit('#f4f0e0'), .08, 0, .03);
        animations.push((t) => { record.rotation.z = -t * 1.5; });
        box(jukebox, 1.08, .62, .06, '#2a1712', 0, .72, .48);
        for (let i = 0; i < 5; i++) box(jukebox, .1, .54, .04, GOLD, -.4 + i * .2, .72, .52);
        for (let i = 0; i < 6; i++) box(jukebox, .12, .1, .05, lit(i % 2 ? '#f4f0e0' : '#e8453a'), -.4 + i * .16, 1.14, .52);
        box(jukebox, 1.7, .16, .95, '#2a1712', 0, .08, 0);
    }
    hotspot(jukebox, 'Look-at', 'Jukebox', openJukebox, { menu: 'jukebox' });

    // MUSIC CORNER under the paintings: trombone on its stand, and a music stand
    const tripod = (p, x) => {
        [0, 2.1, 4.2].forEach((turn) => { const leg = group(p, x, 0, 0); leg.rotation.y = turn; box(leg, .06, .06, .5, '#1d1d20', 0, .1, .22).rotation.x = .3; });
    };
    const trombone = group(inside, 1.1, 0, -3.3);
    {
        const BRASS = '#e3b02e', SHINE = '#f7d667', SILVER = '#d5d8dc';
        tripod(trombone, .32); cyl(trombone, .04, .04, 1.1, '#1d1d20', .32, .6, 0, 6);
        const horn = group(trombone, 0, .2, 0); horn.rotation.x = -.25;
        const tube = (x, from, to, c = BRASS, r = .05) => cyl(horn, r, r, to - from, c, x, (from + to) / 2, 0, 6);
        tube(-.42, .1, 2.05); tube(-.2, .1, 2.3);                                            // the slide
        box(horn, .32, .1, .1, SHINE, -.31, .1, 0); box(horn, .22, .06, .06, SILVER, -.31, 1.35, 0); box(horn, .22, .06, .06, SILVER, -.31, 1.75, 0);
        cyl(horn, .09, .05, .16, SILVER, -.42, 2.12, 0, 8);                                  // mouthpiece
        box(horn, .62, .1, .1, SHINE, .06, 2.33, 0); tube(.32, 1.2, 2.3);                    // the bend at the top
        cyl(horn, .06, .14, .3, BRASS, .32, 1.2, 0, 10); cyl(horn, .14, .4, .28, SHINE, .32, .92, 0, 12);   // the bell
        cyl(horn, .4, .4, .03, BRASS, .32, .77, 0, 12); box(horn, .5, .06, .06, SILVER, .06, 1.6, 0);
        clickArea(trombone, 1.2, 2.5, .7, 1.25);
    }
    hotspot(trombone, 'Play', 'Trombone', useText('trombone'), { menu: 'trombone' });

    const musicStand = group(inside, -.8, 0, -3.3); musicStand.rotation.y = .6;   // turned towards the trombone
    {
        tripod(musicStand, 0); cyl(musicStand, .04, .04, 1.4, '#1d1d20', 0, .75, 0, 6);
        const desk = group(musicStand, 0, 1.5, .05); desk.rotation.x = -.6;
        box(desk, 1.35, .9, .05, '#1d1d20', 0, 0, 0); box(desk, 1.35, .06, .16, '#2b2b30', 0, -.44, .07);
        const sheet = picture(26, 34, (g) => {
            g.fillStyle = '#f4efdf'; g.fillRect(0, 0, 26, 34);
            for (let row = 0; row < 3; row++) {
                g.fillStyle = '#b3ab97'; for (let l = 0; l < 4; l++) g.fillRect(2, 4 + row * 10 + l * 2, 22, 1);
                g.fillStyle = '#17130d'; [4, 9, 14, 20].forEach((x, i) => { const y = 5 + row * 10 + (i * 5 + row * 3) % 6; g.fillRect(x, y, 3, 2); g.fillRect(x + 2, y - 4, 1, 4); });
            }
        });
        [-.31, .31].forEach((x) => { add(desk, new THREE.PlaneGeometry(.58, .78), new THREE.MeshBasicMaterial({ map: sheet }), x, .01, .035).rotation.z = x * -.08; });
        clickArea(musicStand, 1.4, 2, .7, 1);
    }
    hotspot(musicStand, 'Read', 'Sheet music', useText('sheetmusic'), { menu: 'sheetmusic' });

    // Jonathan stands on the rug, in a pool of warm light
    const me = buildJonathan(0, 1.5);
    hotspot(me, 'Talk-to', 'Jonathan', talkToJonathan, { npc: true, menu: 'jonathan' });
    const shadow = add(inside, new THREE.CircleGeometry(.95, 10), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .35 }), 0, .07, 1.5);
    shadow.rotation.x = -Math.PI / 2; shadow.scale.y = .7;
    const spot = new THREE.SpotLight('#ffd9a0', 90, 0, .5, .8); spot.position.set(0, 9, 5); spot.target.position.set(0, 0, 1.2);
    inside.add(spot, spot.target);
    const glow = new THREE.PointLight('#ff9a48', 7, 7); glow.position.set(-5.1, 1.4, -3.4); inside.add(glow);
    animations.push((t) => { glow.intensity = 7 + Math.sin(t * 9) * .7 + Math.sin(t * 23) * .4; });

    // PROJECTS: quest board
    const board = group(inside, -8.5, 0, .9); board.rotation.y = Math.PI / 2;   // back against the west wall, facing Jonathan
    [-1, 1].forEach((x) => box(board, .18, 2.1, .18, DARK_WOOD, x, 1.05, 0));
    const face = group(board, 0, 1.4, .05); face.rotation.x = -.45;
    box(face, 2.3, 1.5, .14, DARK_WOOD, 0, 0, 0); box(face, 2, 1.2, .16, '#8f7142', 0, 0, .02);
    [[-.6, .2, .1], [.1, .25, -.08], [.65, .1, .06], [-.3, -.32, -.05], [.4, -.3, .1]].forEach(([x, y, r], i) => {
        const n = box(face, .46, .42, .02, ['#e0d3a8', '#cbb98f'][i % 2], x, y, .12); n.rotation.z = r;
        box(face, .28, .04, .02, '#5b4a33', x, y, .135); box(face, .07, .07, .04, '#a3231a', x, y + .17, .14);
    });
    hotspot(board, 'Read', 'Quest board (Projects)', goTo('./projects.html'), { menu: 'board' });

    // SKILLS: weapon rack
    const rack = group(inside, 8.5, 0, 2.15); rack.rotation.y = -Math.PI / 2;   // back against the east wall, facing Jonathan
    box(rack, 2.7, .3, .8, DARK_WOOD, 0, .15, 0); box(rack, 2.7, .16, .16, '#6d4e2c', 0, 1.2, -.2);
    [-1.25, 1.25].forEach((x) => box(rack, .18, 1.4, .18, DARK_WOOD, x, .7, -.2));
    const tool = (x) => { const g = group(rack, x, .3, .1); g.rotation.x = -.3; return g; };
    const sword = tool(-.8); box(sword, .18, 1.4, .06, '#3f8f86', 0, 1.1, 0); box(sword, .56, .12, .14, GOLD, 0, .42, 0); box(sword, .11, .4, .12, '#2c2117', 0, .2, 0);
    const shield = tool(0); cyl(shield, .55, .55, .12, '#35568a', 0, .75, 0, 8).rotation.x = Math.PI / 2; box(shield, .14, .8, .06, GOLD, 0, .75, .09); box(shield, .8, .14, .06, GOLD, 0, .75, .09);
    const axe = tool(.8); cyl(axe, .06, .06, 1.8, '#6d4e2c', 0, .9, 0, 5); box(axe, .62, .5, .08, '#8f2c22', 0, 1.5, 0);
    hotspot(rack, 'Inspect', 'Weapon rack (Skills)', goTo('./skills.html'), { menu: 'rack' });

    // BLOG: journal on a stand, with a bookshelf behind it
    const shelf = group(inside, -8, 0, -5.05);
    box(shelf, 1.7, 2.9, .7, DARK_WOOD, 0, 1.45, 0);
    [.6, 1.45, 2.3].forEach((y) => {
        box(shelf, 1.45, .65, .1, '#1d140a', 0, y, .33);
        for (let i = 0; i < 6; i++) box(shelf, .17, rand(.4, .58), .2, pick(['#7a2018', '#35568a', '#3d6b3a', '#a08a3a']), -.55 + i * .22, y - .05, .4);
    });
    hotspot(shelf, 'Search', 'Bookshelf', openBooks, { menu: 'bookshelf' });
    const lectern = group(inside, -7.1, 0, -2.2); lectern.rotation.y = .5;   // turned a little towards Jonathan
    cyl(lectern, .16, .4, 1.1, DARK_WOOD, 0, .55, 0, 6);
    const book = group(lectern, 0, 1.25, 0); book.rotation.x = .5;
    box(book, 1.4, .1, .95, '#7a2018', 0, 0, 0);
    [-1, 1].forEach((s) => { const pg = box(book, .62, .1, .82, '#e0d3a8', s * .32, .1, 0); pg.rotation.z = s * .12;
        [-.2, 0, .2].forEach((z) => box(pg, .4, .02, .05, '#5b4a33', 0, .055, z)); });
    hotspot(lectern, 'Read', 'Journal (Blog)', goTo('./blog.html'), { menu: 'journal' });

    /* ============================================================
       SECRET VAULT, same size as the tavern so the camera fits
       ============================================================ */
    const vault = new THREE.Scene();
    vault.background = new THREE.Color('#000000');
    vault.add(new THREE.HemisphereLight('#c9c4ff', '#4a3a2c', 1.5));
    const vaultLamp = new THREE.DirectionalLight('#ffe2b0', 1.1); vaultLamp.position.set(-3, 9, 6); vault.add(vaultLamp);
    {
        const SLABS = ['#4d4a54', '#46434d', '#54515c', '#403d47'];
        for (let x = -9; x < 9; x += 1.5) for (let z = -5.5; z < 5.5; z += 1.375) box(vault, 1.46, .1, 1.335, pick(SLABS), x + .75, -.05, z + .69);
        stoneWall(vault, -9.4, 9.4, 5, -5.8, .5, 1.2, .7);
        [-1, 1].forEach((s) => {
            const side = group(vault, s * 9.25, 0, 0); side.rotation.y = Math.PI / 2; stoneWall(side, -5.8, 5.8, 3, 0, .4, 1.2, .7);
            stoneWall(group(vault, 0, 0, 5.9), -9.4, 9.4, 1, 0, .4, 1.2, .6);
            // Torches on the back wall
            const torch = group(vault, s * 3.4, 1.7, -5.3);
            cyl(torch, .12, .06, .7, DARK_WOOD, 0, 0, .1, 6); cyl(torch, .18, .13, .16, IRON, 0, .4, .1, 6);
            fire(torch, .75, 1.05, 0, .45, .1).rotation.x = -.35;
            const l = new THREE.PointLight('#ff9a45', 9, 9, 1); l.position.set(s * 3.4, 2.6, -4); vault.add(l);
        });
        box(vault, 6.4, .03, 4, '#3b1f52', 0, .02, .2); box(vault, 6, .04, 3.6, GOLD, 0, .025, .2); box(vault, 5.8, .05, 3.4, '#4d2a6b', 0, .03, .2);
        const shine = new THREE.PointLight('#ffd75e', 10, 7, 1); shine.position.set(0, 2.6, 1); vault.add(shine);

        // Treasure chest, lid open
        const chest = group(vault, 0, 0, -.2);
        box(chest, 2.3, 1, 1.4, '#6d4424', 0, .5, 0); [-.95, 0, .95].forEach((x) => box(chest, .18, 1.04, 1.44, GOLD, x, .5, 0));
        box(chest, 2.1, .1, 1.2, '#ffd23a', 0, 1, 0);
        for (let i = 0; i < 26; i++) cyl(chest, .13, .13, .05, pick(['#ffd23a', '#e0a92c', '#fff0a0']), rand(-.9, .9), rand(1.05, 1.22), rand(-.45, .5), 8).rotation.set(rand(-.5, .5), 0, rand(-.5, .5));
        [[-.5, '#d2342a'], [.15, '#35b06a'], [.62, '#4a8fe0']].forEach(([x, c], i) => { add(chest, new THREE.OctahedronGeometry(.17), c, x, 1.28, .1 + i * .1); });
        const lid = group(chest, 0, 1, -.7); lid.rotation.x = -1.15;
        const curve = cyl(lid, .7, .7, 2.3, '#7a4d29', 0, 0, .7, 10); curve.rotation.z = Math.PI / 2; curve.scale.x = .55;
        [-.95, 0, .95].forEach((x) => { const b = cyl(lid, .72, .72, .18, GOLD, x, 0, .7, 10); b.rotation.z = Math.PI / 2; b.scale.x = .55; });
        hotspot(chest, 'Open', 'Treasure chest', talk('treasure'), { menu: 'chest' });

        // Piles of gold
        [[-7.3, -3.6, 1.5], [7.3, -3.7, 1.4], [-7.5, 1.2, 1.1], [7.4, 2, 1]].forEach(([x, z, size]) => {
            const pile = group(vault, x, 0, z);
            cone(pile, size, size * .8, '#d9a21f', 0, size * .4, 0, 9);
            for (let i = 0; i < 34; i++) {
                const a = rand(0, 6.28), r = rand(.05, 1), up = (1 - r) * size * .8;
                cyl(pile, .15, .15, .05, pick(['#ffd23a', '#e0a92c', '#fff0a0', '#c98f1a']), Math.cos(a) * r * size, up + .06, Math.sin(a) * r * size, 8).rotation.set(rand(-.7, .7), 0, rand(-.7, .7));
            }
            hotspot(pile, 'Take', 'Gold coins', useText('gold'), { menu: 'gold' });
        });

        // The Sacred Nub
        const nub = group(vault, 2.3, 0, 3.4); nub.scale.setScalar(.85);
        cyl(nub, .95, 1.1, .3, '#736d7c', 0, .15, 0, 8); cyl(nub, .6, .75, .9, '#625d6b', 0, .7, 0, 8); cyl(nub, .85, .7, .18, GOLD, 0, 1.2, 0, 8);
        const top = group(nub, 0, 1.3, 0);
        cyl(top, .34, .44, .35, '#7d120c', 0, .15, 0, 10); cyl(top, .56, .44, .3, new THREE.MeshBasicMaterial({ color: '#ff2415' }), 0, .45, 0, 10); cyl(top, .4, .56, .1, new THREE.MeshBasicMaterial({ color: '#ff5a48' }), 0, .64, 0, 10);
        animations.push((t) => { top.position.y = 1.42 + Math.sin(t * 1.6) * .08; top.rotation.y = t * .6; });
        hotspot(nub, 'Touch', 'Sacred Nub', useText('nub'), { menu: 'nub' });

        // The python guarding it all
        const snake = group(vault, -2.2, 0, 3.4); snake.rotation.y = .3;
        [[.8, .2, '#3f8a3a'], [.62, .52, '#4c9c45'], [.42, .82, '#3f8a3a']].forEach(([r, y, c]) => { add(snake, new THREE.TorusGeometry(r, .22, 6, 12), c, 0, y, 0).rotation.x = Math.PI / 2; });
        const neck = group(snake, 0, .9, .15);
        cyl(neck, .17, .21, .9, '#4c9c45', 0, .4, 0, 7); box(neck, .2, .8, .06, '#e3d27a', 0, .4, .17);
        const snout = group(neck, 0, .95, .12);
        box(snout, .5, .32, .62, '#4c9c45', 0, 0, .1); box(snout, .44, .08, .56, '#e3d27a', 0, -.18, .12);
        [-.17, .17].forEach((x) => { box(snout, .13, .14, .14, '#ffe14a', x, .17, .2); box(snout, .05, .12, .03, '#111111', x, .17, .28); });
        const tongue = group(snout, 0, -.06, .42); box(tongue, .05, .03, .3, '#e0261c', 0, 0, .12); [-1, 1].forEach((s) => { box(tongue, .04, .03, .14, '#e0261c', s * .05, 0, .3).rotation.y = s * .5; });
        animations.push((t) => { neck.rotation.set(-.12, Math.sin(t * .7) * .3, Math.sin(t * 1.1) * .1); tongue.scale.z = t % 2.4 < .4 ? 1 : .2; });
        if (calm || !renderer) neck.rotation.x = -.12;
        hotspot(snake, 'Talk-to', 'Python', talk('snake'), { npc: true, menu: 'snake' });

        // Four pillars, each holding something Jonathan loves. Gives back a group standing on top of it
        const pillar = (x, z) => {
            const p = group(vault, x, 0, z);
            cyl(p, .85, .95, .25, '#736d7c', 0, .12, 0, 8); cyl(p, .6, .68, 1.1, '#625d6b', 0, .7, 0, 8); cyl(p, .95, .7, .22, '#7d7688', 0, 1.3, 0, 8);
            const glow = new THREE.PointLight('#ffe6b0', 5, 4, 1); glow.position.set(0, 3.2, 1); p.add(glow);
            clickArea(p, 1.9, 2.9, 1.7, 1.45);
            return p;
        };
        const flat = (map) => new THREE.MeshBasicMaterial({ map });

        // Splatoon 2: a red game case with ink all over it
        const gamePillar = pillar(-4.4, -2.7);
        {
            const box3d = group(gamePillar, 0, 1.42, .1); box3d.rotation.x = -.4;
            box(box3d, 1.05, 1.5, .16, '#d3131b', 0, .75, 0);
            add(box3d, new THREE.PlaneGeometry(.93, 1.38), flat(picture(40, 60, (g) => {
                g.fillStyle = '#20222c'; g.fillRect(0, 0, 40, 60);
                const splat = (c, x, y, r) => {
                    g.fillStyle = c;
                    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r) g.fillRect(x + a, y + b, 1, 1);
                    [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1.4], [1.4, 0], [0, 1.4], [-1.4, 0]].forEach(([a, b]) => g.fillRect(Math.round(x + a * r), Math.round(y + b * r), 3, 3));
                };
                splat('#f02d7d', 9, 13, 8); splat('#19d719', 31, 22, 8); splat('#f02d7d', 30, 50, 6); splat('#19d719', 8, 46, 7); splat('#f02d7d', 20, 34, 5);
                g.fillStyle = '#ffffff';   // a big 2
                [[14, 20, 12, 3], [23, 23, 3, 7], [14, 30, 12, 3], [14, 33, 3, 7], [14, 40, 12, 3]].forEach((r) => g.fillRect(...r));
            })), 0, .75, .085);
        }
        hotspot(gamePillar, 'Look-at', 'Splatoon 2', useText('splatoon'), { menu: 'splatoon' });

        // Dad's catcher's mitt, with the ball still in it
        const mittPillar = pillar(4.4, -2.7);
        {
            const mitt = group(mittPillar, 0, 2.1, .1); mitt.rotation.x = -.45; mitt.scale.setScalar(1.15);
            cyl(mitt, .6, .6, .2, '#6e3d1c', 0, 0, -.05, 12).rotation.x = Math.PI / 2;
            add(mitt, new THREE.TorusGeometry(.53, .17, 6, 14), '#9a5a2b', 0, 0, .05);
            const thumb = box(mitt, .24, .56, .24, '#9a5a2b', -.62, .16, .04); thumb.rotation.z = .35;
            for (let i = 0; i < 4; i++) box(mitt, .05, .24, .06, '#e2c08c', -.33 + i * .2, .52, .22);       // laces
            box(mitt, .5, .2, .22, '#7d4922', .05, -.62, 0); box(mitt, .4, .05, .06, '#e2c08c', -.42, .47, .2).rotation.z = .7;
            add(mitt, new THREE.IcosahedronGeometry(.23, 1), '#f4f0e6', .06, -.06, .2);
            [-1, 1].forEach((n) => { box(mitt, .03, .24, .03, '#c8261c', .06 + n * .1, -.06, .4).rotation.z = n * .3; });
        }
        hotspot(mittPillar, 'Look-at', "Dad's catcher's mitt", useText('mitt'), { menu: 'mitt' });

        // Picture frame. Shows GIRLFRIEND_PHOTO from content.js, or a heart until there is one
        const framePillar = pillar(-4.9, 2.6);
        {
            const frame = group(framePillar, 0, 1.42, .1); frame.rotation.x = -.4;
            box(frame, 1.3, 1.5, .12, GOLD, 0, .75, 0); box(frame, 1.12, 1.32, .13, '#7d5a12', 0, .75, .005);
            const heart = picture(26, 32, (g) => {
                g.fillStyle = '#f6dfe3'; g.fillRect(0, 0, 26, 32);
                ['.xx...xx.', 'xxxx.xxxx', 'xxxxxxxxx', 'xxxxxxxxx', '.xxxxxxx.', '..xxxxx..', '...xxx...', '....x....'].forEach((row, y) => [...row].forEach((c, x) => { if (c === 'x') { g.fillStyle = y < 2 && x < 3 ? '#ff8fa3' : '#d92f4b'; g.fillRect(4 + x * 2, 8 + y * 2, 2, 2); } }));
            });
            let photo = heart;
            if (GIRLFRIEND_PHOTO) { photo = new THREE.TextureLoader().load(GIRLFRIEND_PHOTO); photo.colorSpace = THREE.SRGBColorSpace; }
            add(frame, new THREE.PlaneGeometry(1.04, 1.24), flat(photo), 0, .75, .075);
        }
        hotspot(framePillar, 'Look-at', 'Picture frame', useText('girlfriend'), { menu: 'girlfriend' });

        // Coconut Mamitas: a white ice cream bar on a stick
        const icePillar = pillar(4.9, 2.6);
        {
            const bar = group(icePillar, 0, 1.42, .1); bar.rotation.x = -.4; bar.scale.setScalar(1.1);
            cyl(bar, .3, .36, .14, '#8b8f97', 0, .07, 0, 10);                                          // little silver holder
            box(bar, .15, .5, .07, '#d9ad6c', 0, .32, 0);                                              // the stick
            box(bar, .72, .85, .28, '#fbfaf4', 0, .95, 0);
            cyl(bar, .36, .36, .28, '#fbfaf4', 0, 1.37, 0, 14).rotation.x = Math.PI / 2;               // rounded top
            [-.18, .18].forEach((x) => box(bar, .1, .75, .03, '#e6e3d6', x, .98, .145));               // the two grooves
            [[-.02, 1.52], [.26, 1.2], [-.28, .72], [.03, .8], [.0, 1.18], [-.29, 1.3], [.29, .68]].forEach(([x, y], n) => box(bar, .07, .03, .03, '#cfc8b2', x, y, .15).rotation.z = n);   // coconut bits
        }
        hotspot(icePillar, 'Look-at', 'Coconut Mamitas', useText('mamitas'), { menu: 'mamitas' });

        // Ladder back up
        const ladder = group(vault, 0, 0, -5.25);
        [-.45, .45].forEach((x) => box(ladder, .13, 4.4, .13, '#8a6234', x, 2.2, 0)); for (let i = 0; i < 8; i++) box(ladder, .9, .11, .1, '#a17640', 0, .35 + i * .55, 0);
        clickArea(ladder, 1.3, 4.4, .5, 2.2);
        hotspot(ladder, 'Climb', 'Ladder', leaveVault, { menu: 'ladder' });
    }
    let room = inside;   // where the visitor is now

    /* ============================================================
       CHATHEADS AND MINIMAP (photographed once, at the start)
       ============================================================ */
    animations.forEach((fn) => fn(0));
    if (renderer) {
        renderer.setSize(104, 104, false);
        const studio = new THREE.Scene(), model = me.clone();
        model.position.set(0, 0, 0); model.scale.setScalar(1);
        studio.add(new THREE.HemisphereLight('#ffffff', '#8a8070', 2.2), model);
        const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(-2, 2, 4); studio.add(sun);
        const cam = new THREE.PerspectiveCamera(20, 1, .1, 20);
        cam.position.set(.7, 2.79, 3.6); cam.lookAt(0, 1.54, 0);
        renderer.render(studio, cam);
        heads.Jonathan = renderer.domElement.toDataURL();
    } else {
        heads.Jonathan = './Images/ui/jonathan.png';
        const map = new Image();
        map.onload = () => $('minimap').getContext('2d').drawImage(map, 0, 0);
        map.src = './Images/ui/minimap.png';
    }
    if (renderer) {
        renderer.setSize(150, 150, false);
        const cam = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 50); cam.position.set(0, 20, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
        renderer.render(inside, cam);
        const m = $('minimap').getContext('2d'); m.drawImage(renderer.domElement, 0, 0);
        const dot = (o, c) => {
            const p = o.getWorldPosition(new THREE.Vector3()), x = Math.round(75 + p.x * 7.5), y = Math.round(75 + p.z * 7.5);
            m.fillStyle = '#000'; m.fillRect(x - 1, y - 1, 5, 5); m.fillStyle = c; m.fillRect(x - 1, y - 1, 4, 4);
        };
        dot(me, '#ffffff');
        [board, rack, lectern, shelf, laptop, pc, jukebox].forEach((o) => dot(o, '#ff2010'));
    }

    /* ============================================================
       MOUSE, CAMERA, GAME LOOP
       ============================================================ */
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    let hovered = null, isInside = false, aspect = 1, panX = 0, drag = null;

    function point(e) {
        mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
        if (!isInside) return;
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(room.children, true)[0];
        setHover((hit && hit.object.userData.spot) || null);
    }
    function setHover(spot) {
        if (spot === hovered) return;
        hovered = spot;
        $('game').style.cursor = spot ? 'pointer' : 'default';
        $('hover-text').textContent = '';
        if (spot) {
            const b = document.createElement('b'); b.textContent = spot.name; b.className = spot.npc ? 'npc' : '';
            const more = optionsFor(spot).length - 1;
            $('hover-text').append(spot.verb + ' ', b, ` / ${more} more option${more === 1 ? '' : 's'}`);
        }
    }
    const maxPan = () => (renderer ? Math.max(0, 5 * (1.5 - aspect)) : 0);   // narrow screens can drag sideways
    addEventListener('pointermove', (e) => {
        if (drag) panX = THREE.MathUtils.clamp(drag.pan - (e.clientX - drag.x) * .025, -maxPan(), maxPan());
        if (e.target === $('game')) point(e); else setHover(null);
    });
    // Right click, or hold your finger still for half a second
    let holding = null, held = false, touching = false;
    $('game').addEventListener('pointerdown', (e) => {
        held = false; touching = e.pointerType === 'touch';
        if (e.button) return;
        drag = { x: e.clientX, pan: panX }; point(e);
        if (touching) holding = setTimeout(() => { held = true; drag = null; openMenu(e.clientX, e.clientY, hovered); }, 500);
    });
    addEventListener('pointermove', (e) => { if (drag && Math.abs(e.clientX - drag.x) > 8) clearTimeout(holding); });
    ['pointerup', 'pointercancel'].forEach((name) => addEventListener(name, () => clearTimeout(holding)));
    $('game').addEventListener('contextmenu', (e) => {
        if (!isInside) return;
        e.preventDefault();
        if (touching) return;   // the finger hold above takes care of phones
        point(e);
        openMenu(e.clientX, e.clientY, hovered);
    });
    addEventListener('pointerup', () => { setTimeout(() => { drag = null; }); });
    addEventListener('pointercancel', () => { drag = null; });
    $('game').addEventListener('click', (e) => {
        if (held) { held = false; return; }   // that was a long press
        if (!isInside || (drag && Math.abs(e.clientX - drag.x) > 8)) return;   // that was a drag
        point(e);
        const x = document.createElement('i');
        x.className = hovered ? 'click-x hit' : 'click-x';
        x.style.left = e.clientX + 'px'; x.style.top = e.clientY + 'px';
        document.body.append(x); setTimeout(() => x.remove(), 500);
        if (hovered) hovered.action();
    });

    function resize() {
        aspect = innerWidth / innerHeight;
        if (renderer) renderer.setSize(Math.round(LINES * aspect), LINES, false);
        camera.aspect = aspect; camera.updateProjectionMatrix();
        panX = THREE.MathUtils.clamp(panX, -maxPan(), maxPan());
    }
    addEventListener('resize', resize); resize();

    const v = new THREE.Vector3();
    function placeCamera() {
        // Far enough back to fit the room, looking down from above
        const halfWidth = aspect < 1.2 ? 5.5 : 9.8;
        const d = Math.max(26, halfWidth / (Math.tan(35 * Math.PI / 360) * aspect));
        camera.position.set(panX, d * .82, .9 + d * .57);
        camera.lookAt(panX, 0, .9);
    }

    // Yellow text over someone's head
    let shout = null;
    function updateShout(now) {
        if (shout && now > shout.until) { shout = null; $('shout').textContent = ''; }
        if (shout) {
            shout.npc.g.getWorldPosition(v); v.y += shout.npc.height; v.project(camera);
            $('shout').style.transform = `translate(${Math.round((v.x + 1) / 2 * innerWidth)}px, ${Math.round((1 - v.y) / 2 * innerHeight)}px) translate(-50%, -100%)`;
        }
    }

    function frame() {
        requestAnimationFrame(frame);
        if (!isInside) return;   // nothing to draw while the login screen is up
        const now = performance.now() / 1000;
        if (renderer && !calm) animations.forEach((fn) => fn(now));
        placeCamera();
        if (renderer) renderer.render(room, camera);
        else { camera.updateMatrixWorld(); room.updateMatrixWorld(); }   // drawing normally does this; clicking needs it
        updateShout(now);
    }
    frame();

    return {
        shout(text) {
            shout = { npc: npcs.Jonathan, until: performance.now() / 1000 + SHOUT_FOR };
            $('shout').textContent = text;
        },
        goToRoom(name) { room = name === 'vault' ? vault : inside; panX = 0; setHover(null); shout = null; $('shout').textContent = ''; },
        goInside() { isInside = true; },
        goOutside() { isInside = false; setHover(null); shout = null; $('shout').textContent = ''; },
    };
}
})();
