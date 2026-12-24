/* Front page: login screen -> tavern. Text and photos are in content.js */
(() => {
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));

// Repeatable "random" so everything looks the same every visit
let seed = 7;
const rand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const pick = (list) => list[Math.floor(rand(0, list.length))];

// Speckled stone and parchment for the interface
function speckled(name, base, colors) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) { g.fillStyle = pick(colors); g.fillRect(Math.floor(rand(0, 64)), Math.floor(rand(0, 64)), Math.ceil(rand(0, 3)), 1); }
    document.documentElement.style.setProperty(name, `url(${c.toDataURL()})`);
}
speckled('--stone-texture', '#494034', ['#50473a', '#423a2f', '#544a3c', '#3e362b']);
speckled('--paper-texture', '#cbb98f', ['#c4b186', '#d1c098', '#bfab7f', '#c8b58a']);

/* ============================================================
   CHATBOX
   ============================================================ */
const heads = {};     // name -> little 3D portrait, filled in by buildWorld
let pages = [], page = 0;

function showPage() {
    if (page >= pages.length) return showOptions();
    const [who, text] = pages[page];
    $('options').hidden = true;
    $('speech').hidden = false;
    $('speech').classList.toggle('from-player', who === 'Jonathan');
    if (heads[who]) $('chathead').src = heads[who]; else $('chathead').removeAttribute('src');
    $('speaker').textContent = who;
    $('line').textContent = text;
    $('next').focus({ preventScroll: true });
}
function showOptions() {
    $('speech').hidden = true;
    $('options').hidden = false;
    $('choices').firstChild.focus({ preventScroll: true });
}
function say(name) { pages = DIALOGUE[name]; page = 0; showPage(); }

$('next').onclick = () => { page++; showPage(); };
CHOICES.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.text;
    b.onclick = () => (c.gallery ? openPhoto(0) : say(c.talk));
    $('choices').append(b);
});
// Press 1, 2, 3 to pick an option, like in game
addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || $('options').hidden || $('gallery').open) return;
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
   MOVING BETWEEN SCREENS
   ============================================================ */
let world = null;       // the 3D stuff; stays null if WebGL isn't available
let entering = false;

async function enterTavern(skipIntro) {
    if (entering) return;
    entering = true;
    document.body.classList.remove('at-title');
    if (!skipIntro) {
        if (world) { world.openDoors(); await wait(1500); }
        $('loading').classList.add('show');
        await wait(500);
    }
    if (world) world.goInside();
    $('title-screen').hidden = true;
    $('tavern').inert = false;
    document.body.classList.add('in-tavern');
    $('loading').classList.remove('show');
    say('welcome');
}
$('title-screen').onclick = () => enterTavern(false);

try { world = buildWorld(); }
catch (err) { console.warn('3D is not available, showing the menu only.', err); }

// Coming back from Projects/Skills/Blog? Go straight into the tavern.
const nav = performance.getEntriesByType('navigation')[0];
if (document.referrer.startsWith(location.origin + '/') && nav && nav.type === 'navigate') enterTavern(true);

/* ============================================================
   3D WORLD
   ============================================================ */
function buildWorld() {
    const LINES = 500;   // height of the picture in pixels. Lower = chunkier
    const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: false, alpha: true });
    renderer.setClearColor(0x000000, 0);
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

    /* ---------- pixel fire, shared by the torches and the fireplace ---------- */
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
       LOGIN SCREEN: castle doors with two braziers
       ============================================================ */
    const gate = new THREE.Scene();
    gate.background = new THREE.Color('#000000');
    gate.fog = new THREE.Fog('#000000', 14, 34);
    gate.add(new THREE.HemisphereLight('#a3a8b5', '#2a2018', 1.6));
    const DOOR_W = 1.85, DOOR_H = 4.6;
    const arch = (x, y) => Math.abs(x) < DOOR_W && y < DOOR_H - Math.max(0, Math.abs(x) - 1.1);
    stoneWall(gate, -16, 16, 15, 0, 1, 1.3, .75, arch);
    for (let x = -12; x < 12; x += 1.5) for (let z = .5; z < 20; z += 1.5) box(gate, 1.47, .1, 1.47, pick(['#4a463f', '#443f39', '#504b43']), x + .75, -.05, z + .75);
    [-1, 1].forEach((s) => {
        cyl(gate, .55, .7, 9, '#5b574f', s * 2.9, 4.5, .8, 8);
        cyl(gate, .85, .95, .6, '#736d63', s * 2.9, .3, .8, 8);
        box(gate, 1.7, 3.6, .1, '#6f1712', s * 6.3, 5.3, .6); box(gate, .25, 3.6, .12, GOLD, s * 6.3, 5.3, .62);
        cone(gate, .85, .9, '#6f1712', s * 6.3, 3.1, .6, 4).rotation.x = Math.PI;
    });
    // Door frame and doorstep
    box(gate, 5.2, .9, 1.6, '#736d63', 0, 5.3, .1);
    [-1, 1].forEach((s) => box(gate, .75, 5, 1.6, '#6b665d', s * 2.2, 2.5, .1));
    box(gate, 4.4, .1, 3, '#4a463f', 0, -.05, -.9);
    const doors = [-1, 1].map((s) => {
        const hinge = group(gate, s * DOOR_W, 0, .1);
        for (let i = 0; i < 4; i++) box(hinge, .46, 4.9, .2, WOODS[i], -s * (.24 + i * .475), 2.45, 0);
        [.9, 2.5, 4.1].forEach((y) => box(hinge, 1.8, .2, .28, IRON, -s * .95, y, 0));
        cyl(hinge, .14, .14, .1, GOLD, -s * 1.6, 2, .2, 8).rotation.x = Math.PI / 2;
        return hinge;
    });
    add(gate, new THREE.PlaneGeometry(5, 6), new THREE.MeshBasicMaterial({ color: '#5e3a18', fog: false }), 0, 3, -1.5);
    const braziers = [-1, 1].map((s) => {
        const b = group(gate, 0, 0, 4);
        cyl(b, .2, .45, 1.8, IRON, 0, .9, 0, 6); cyl(b, .8, .35, .6, '#3a3b3d', 0, 2, 0, 8);
        fire(b, 1.9, 3, 0, 2.1, .1);
        const l = new THREE.PointLight('#ffb070', 13, 13, 1.1); l.position.set(0, 3.4, .6); b.add(l);
        animations.push((t) => { l.intensity = 13 + Math.sin(t * 9 + s) * 1.5 + Math.sin(t * 15) * 1.2; });
        b.userData.side = s;
        return b;
    });

    /* ============================================================
       TAVERN, seen from above. x = left/right, z = back/front
       ============================================================ */
    const inside = new THREE.Scene();
    inside.background = new THREE.Color('#000000');
    inside.add(new THREE.HemisphereLight('#fff4de', '#6d6250', 2.2));
    const lamp = new THREE.DirectionalLight('#fff0d0', 1.5); lamp.position.set(-5, 9, 6); inside.add(lamp);

    // Mark something as clickable: "verb name". hint = height of a yellow arrow, for the main three
    function hotspot(obj, verb, name, action, { npc = false, hint = 0 } = {}) {
        const spot = { verb, name, action, npc };
        if (hint) {
            const a = group(obj, 0, hint, 0);
            a.rotation.x = -.6; cone(a, .34, .45, '#ffff00', 0, 0, 0, 4).rotation.x = Math.PI; box(a, .16, .5, .16, '#e0c800', 0, .45, 0);
            animations.push((t) => { a.position.y = hint + Math.abs(Math.sin(t * 3)) * .18; });
        }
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
    box(inside, 4.4, .04, 3.4, '#5e1712', 0, .02, 1.3); box(inside, 4, .05, 3, GOLD, 0, .025, 1.3); box(inside, 3.8, .06, 2.8, '#7a2018', 0, .03, 1.3);

    // Fireplace
    const hearth = group(inside, -5.1, 0, -5);
    [-1.2, 1.2].forEach((x) => { const p = group(hearth, x, 0, 0); stoneWall(p, -.35, .35, 3, 0, 1.1, .7, .7); });
    box(hearth, 3.3, .45, 1.3, '#736d63', 0, 2.3, 0); box(hearth, 1.8, 1.7, .8, '#625d55', 0, 3.3, -.3);
    box(hearth, 1.8, 2.1, .2, '#15110d', 0, 1.05, -.4);
    [-.15, .2].forEach((z) => { cyl(hearth, .14, .14, 1.3, DARK_WOOD, 0, .16, z, 6).rotation.z = Math.PI / 2; });
    fire(hearth, 1.4, 1.9, 0, .15, .1).rotation.x = -.35;
    hotspot(hearth, 'Warm-hands', 'Fireplace', talk('fire'));

    // Cat
    const cat = group(inside, -3.3, 0, -2.7);
    box(cat, .85, .34, .36, '#8a8a86', 0, .42, 0);
    [-.3, .3].forEach((x) => [-.1, .1].forEach((z) => box(cat, .1, .3, .1, '#7a7a76', x, .15, z)));
    const catHead = group(cat, .52, .68, 0); catHead.rotation.y = .9;
    box(catHead, .34, .3, .3, '#96968f', 0, 0, 0); box(catHead, .14, .1, .1, '#c9c5bb', 0, -.06, .18);
    [-.1, .1].forEach((x) => { cone(catHead, .07, .16, '#7a7a76', x, .22, 0, 4); box(catHead, .06, .06, .03, '#5fbf3a', x, .04, .16); });
    const tail = group(cat, -.42, .5, 0); box(tail, .09, .6, .09, '#7a7a76', 0, .28, 0); 
    animations.push((t) => { tail.rotation.z = .5 + Math.sin(t * 2) * .25; });
    npcs.Cat = { g: cat, height: 1.2, face: [.52, .68, .9, .55] };
    hotspot(cat, 'Talk-to', 'Cat', talk('cat'), { npc: true });

    // Paintings: your real photos
    PHOTOS.forEach((p, i) => {
        const f = group(inside, -2.05 + i * 1.27, 2.1, -5.35); f.rotation.x = -.35;
        box(f, 1.14, 1.14, .1, GOLD, 0, 0, 0);
        const t = new THREE.TextureLoader().load(p.tiny); t.colorSpace = THREE.SRGBColorSpace;
        add(f, new THREE.PlaneGeometry(.94, .94), new THREE.MeshBasicMaterial({ map: t }), 0, 0, .06);
        hotspot(f, 'View', `Painting: ${p.caption}`, () => openPhoto(i));
    });

    // Blocky people
    function person(parent, name, x, z, turn, { shirt, legs = '#3d3527', skin = '#c79a72', hair = '#3a2513', robe = false, fat = 1 }) {
        const g = group(parent, x, 0, z); g.scale.setScalar(1.25); g.rotation.y = turn;
        if (robe) cyl(g, .27, .44, .85, shirt, 0, .43, 0, 7);
        else [-1, 1].forEach((s) => { box(g, .22, .75, .24, legs, s * .14 * fat, .42, 0); box(g, .23, .12, .36, '#2c2117', s * .14 * fat, .06, .05); });
        const chest = cyl(g, .4 * fat, .29 * fat, .72, shirt, 0, 1.12, 0, 8); chest.scale.z = .62;
        box(g, .56 * fat, .1, .4 * fat, '#2c2117', 0, .8, 0);
        const arms = [-1, 1].map((s) => {
            const a = group(g, s * .46 * fat, 1.4, 0); a.rotation.z = s * .14;
            cyl(a, .13, .1, .42, shirt, 0, -.18, 0, 6); cyl(a, .085, .075, .3, skin, 0, -.5, 0, 6); box(a, .13, .15, .15, skin, 0, -.7, 0);
            return a;
        });
        const head = group(g, 0, 1.74, 0);
        cyl(head, .1, .12, .16, skin, 0, -.24, 0, 6);
        cyl(head, .23, .16, .4, skin, 0, 0, 0, 8);
        box(head, .07, .12, .09, skin, 0, -.02, .23);
        [-.08, .08].forEach((ex) => { box(head, .08, .05, .03, '#f1ede2', ex, .06, .2); box(head, .035, .05, .04, '#1a130d', ex, .06, .205); box(head, .1, .025, .04, hair, ex, .115, .2); });
        box(head, .12, .025, .03, '#7a3b2c', 0, -.12, .175);
        cyl(head, .2, .255, .16, hair, 0, .22, -.02, 8); box(head, .4, .3, .12, hair, 0, .04, -.19);
        const off = rand(0, 6);
        animations.push((t) => {
            const b = Math.sin(t * 1.8 + off);
            chest.scale.y = 1 + b * .015; head.position.y = 1.74 + b * .012;
            arms.forEach((a, i) => { a.rotation.x = b * .06 * (i ? 1 : -1); });
        });
        npcs[name] = { g, height: 2.75 };
        return { g, head };
    }

    // Bar, bottles, innkeeper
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
    [-1.9, -1.45, 1.9].forEach((x) => mug(bar, x, 1.4, 1.1));
    const keeper = person(bar, 'Innkeeper', .1, 0, 0, { shirt: '#d5cba9', hair: '#6b6258', fat: 1.2 });
    box(keeper.g, .5, .95, .08, '#7d5c36', 0, .95, .3);
    cone(keeper.head, .17, .32, '#6b6258', 0, -.2, .1).rotation.x = Math.PI;
    hotspot(keeper.g, 'Talk-to', 'Innkeeper', talk('welcome'), { npc: true });

    const barrel = (x, z) => {
        cyl(inside, .42, .5, .55, '#6d4e2c', x, .82, z, 8); cyl(inside, .5, .42, .55, '#654727', x, .28, z, 8);
        [.2, .9].forEach((y) => cyl(inside, .49, .49, .09, IRON, x, y, z, 8));
    };
    barrel(8.4, -.9); barrel(8.4, .2); barrel(-8.4, 4.7); barrel(-7.3, 4.9);

    // Tables
    const table = (x, z) => {
        const g = group(inside, x, 0, z);
        for (let i = 0; i < 4; i++) box(g, .48, .12, 1.5, WOODS[i], -.75 + i * .5, 1, 0);
        [-.8, .8].forEach((a) => [-.55, .55].forEach((b) => box(g, .14, .95, .14, DARK_WOOD, a, .47, b)));
        [-1.25, 1.25].forEach((b) => { box(g, 1.8, .1, .42, '#6d4e2c', 0, .55, b); [-.7, .7].forEach((a) => box(g, .12, .52, .3, DARK_WOOD, a, .26, b)); });
        cyl(g, .07, .08, .28, '#e9dfc0', 0, 1.2, 0, 6); cone(g, .06, .18, new THREE.MeshBasicMaterial({ color: '#ffc83a' }), 0, 1.44, 0, 4);
        mug(g, -.55, 1.2, .3); mug(g, .5, 1.2, -.2);
        cyl(g, .26, .2, .1, '#7d5c36', .35, 1.1, .4, 8);
    };
    table(-4, 2.9); table(4, 2.9);

    const wizard = person(inside, 'Wizard', -5.7, 2.8, .7, { shirt: '#2c3f8c', hair: '#b9b4a8', robe: true });
    cyl(wizard.head, .42, .42, .05, '#22326f', 0, .2, 0, 10); cone(wizard.head, .26, .75, '#2c3f8c', 0, .58, -.02, 7).rotation.x = -.12;
    cone(wizard.head, .17, .55, '#b9b4a8', 0, -.33, .11).rotation.x = Math.PI;
    hotspot(wizard.g, 'Talk-to', 'Wizard', talk('wizard'), { npc: true });

    const knight = person(inside, 'Knight', 2.7, -.9, -.4, { shirt: '#85898f', legs: '#74787e' });
    cyl(knight.head, .24, .27, .3, '#92969c', 0, .17, -.03, 8); cone(knight.head, .24, .16, '#92969c', 0, .4, -.03, 8);
    box(knight.head, .06, .26, .05, '#92969c', 0, .03, .26); box(knight.g, .3, .5, .04, '#7a2018', 0, 1.12, .27);
    const kShield = group(knight.g, .66, .95, .12); box(kShield, .1, .7, .5, '#7a2018', 0, 0, 0); box(kShield, .12, .5, .1, GOLD, 0, 0, 0);
    hotspot(knight.g, 'Talk-to', 'Knight', talk('knight'), { npc: true });

    const me = person(inside, 'Jonathan', 0, 1.3, 0, { shirt: '#8a1f17', legs: '#2f3b52', hair: '#17110d' });
    const cape = box(me.g, .7, 1.15, .05, '#1f1f22', 0, .92, -.32); cape.rotation.x = .1;
    hotspot(me.g, 'Talk-to', 'Jonathan', talk('who'), { npc: true });

    // PROJECTS: quest board
    const board = group(inside, -7.2, 0, .5);
    [-1, 1].forEach((x) => box(board, .18, 2.1, .18, DARK_WOOD, x, 1.05, 0));
    const face = group(board, 0, 1.4, .05); face.rotation.x = -.45;
    box(face, 2.3, 1.5, .14, DARK_WOOD, 0, 0, 0); box(face, 2, 1.2, .16, '#8f7142', 0, 0, .02);
    [[-.6, .2, .1], [.1, .25, -.08], [.65, .1, .06], [-.3, -.32, -.05], [.4, -.3, .1]].forEach(([x, y, r], i) => {
        const n = box(face, .46, .42, .02, ['#e0d3a8', '#cbb98f'][i % 2], x, y, .12); n.rotation.z = r;
        box(face, .28, .04, .02, '#5b4a33', x, y, .135); box(face, .07, .07, .04, '#a3231a', x, y + .17, .14);
    });
    hotspot(board, 'Read', 'Quest board (Projects)', goTo('./projects.html'), { hint: 2.6 });

    // SKILLS: weapon rack
    const rack = group(inside, 7.3, 0, 1.6);
    box(rack, 2.7, .3, .8, DARK_WOOD, 0, .15, 0); box(rack, 2.7, .16, .16, '#6d4e2c', 0, 1.2, -.2);
    [-1.25, 1.25].forEach((x) => box(rack, .18, 1.4, .18, DARK_WOOD, x, .7, -.2));
    const tool = (x) => { const g = group(rack, x, .3, .1); g.rotation.x = -.3; return g; };
    const sword = tool(-.8); box(sword, .18, 1.4, .06, '#3f8f86', 0, 1.1, 0); box(sword, .56, .12, .14, GOLD, 0, .42, 0); box(sword, .11, .4, .12, '#2c2117', 0, .2, 0);
    const shield = tool(0); cyl(shield, .55, .55, .12, '#35568a', 0, .75, 0, 8).rotation.x = Math.PI / 2; box(shield, .14, .8, .06, GOLD, 0, .75, .09); box(shield, .8, .14, .06, GOLD, 0, .75, .09);
    const axe = tool(.8); cyl(axe, .06, .06, 1.8, '#6d4e2c', 0, .9, 0, 5); box(axe, .62, .5, .08, '#8f2c22', 0, 1.5, 0);
    hotspot(rack, 'Inspect', 'Weapon rack (Skills)', goTo('./skills.html'), { hint: 2.6 });

    // BLOG: journal on a stand, with a bookshelf behind it
    const shelf = group(inside, -8, 0, -5.05);
    box(shelf, 1.7, 2.9, .7, DARK_WOOD, 0, 1.45, 0);
    [.6, 1.45, 2.3].forEach((y) => {
        box(shelf, 1.45, .65, .1, '#1d140a', 0, y, .33);
        for (let i = 0; i < 6; i++) box(shelf, .17, rand(.4, .58), .2, pick(['#7a2018', '#35568a', '#3d6b3a', '#a08a3a']), -.55 + i * .22, y - .05, .4);
    });
    const lectern = group(inside, -7.6, 0, -2.5);
    cyl(lectern, .16, .4, 1.1, DARK_WOOD, 0, .55, 0, 6);
    const book = group(lectern, 0, 1.25, 0); book.rotation.x = .5;
    box(book, 1.4, .1, .95, '#7a2018', 0, 0, 0);
    [-1, 1].forEach((s) => { const pg = box(book, .62, .1, .82, '#e0d3a8', s * .32, .1, 0); pg.rotation.z = s * .12;
        [-.2, 0, .2].forEach((z) => box(pg, .4, .02, .05, '#5b4a33', 0, .055, z)); });
    hotspot(lectern, 'Read', 'Journal (Blog)', goTo('./blog.html'), { hint: 2.1 });

    /* ============================================================
       CHATHEADS AND MINIMAP (photographed once, at the start)
       ============================================================ */
    animations.forEach((fn) => fn(0));
    renderer.setSize(104, 104, false);
    for (const [name, { g, face: f }] of Object.entries(npcs)) {
        const studio = new THREE.Scene(), model = g.clone();
        model.position.set(0, 0, 0); model.scale.setScalar(1); model.rotation.y = f ? -f[2] : 0;
        studio.add(new THREE.HemisphereLight('#ffffff', '#8a8070', 2.2), model);
        const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(-2, 2, 4); studio.add(sun);
        const cam = new THREE.PerspectiveCamera(20, 1, .1, 20);
        const at = f ? new THREE.Vector3(f[0], f[1], 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -f[2]) : new THREE.Vector3(0, name === 'Wizard' ? 1.88 : 1.66, 0);
        const far = f ? 3 : name === 'Wizard' ? 4.4 : 3.3;
        cam.position.set(at.x + (name === 'Jonathan' ? -.9 : .9), at.y + .15, at.z + far); cam.lookAt(at);
        renderer.render(studio, cam);
        heads[name] = renderer.domElement.toDataURL();
    }
    {
        renderer.setSize(150, 150, false);
        const cam = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 50); cam.position.set(0, 20, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
        renderer.render(inside, cam);
        const m = $('minimap').getContext('2d'); m.drawImage(renderer.domElement, 0, 0);
        const dot = (o, c) => {
            const p = o.getWorldPosition(new THREE.Vector3()), x = Math.round(75 + p.x * 7.5), y = Math.round(75 + p.z * 7.5);
            m.fillStyle = '#000'; m.fillRect(x - 1, y - 1, 5, 5); m.fillStyle = c; m.fillRect(x - 1, y - 1, 4, 4);
        };
        Object.entries(npcs).forEach(([n, { g }]) => dot(g, n === 'Jonathan' ? '#ffffff' : '#ffff00'));
        [board, rack, lectern].forEach((o) => dot(o, '#ff2010'));
    }

    /* ============================================================
       MOUSE, CAMERA, GAME LOOP
       ============================================================ */
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    let hovered = null, isInside = false, openedAt = 0, aspect = 1, panX = 0, drag = null;

    function point(e) {
        mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
        if (!isInside) return;
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(inside.children, true)[0];
        setHover((hit && hit.object.userData.spot) || null);
    }
    function setHover(spot) {
        if (spot === hovered) return;
        hovered = spot;
        $('game').style.cursor = spot ? 'pointer' : 'default';
        $('hover-text').textContent = '';
        if (spot) {
            const b = document.createElement('b'); b.textContent = spot.name; b.className = spot.npc ? 'npc' : '';
            $('hover-text').append(spot.verb + ' ', b);
        }
    }
    const maxPan = () => Math.max(0, 5 * (1.5 - aspect));   // narrow screens can drag sideways
    addEventListener('pointermove', (e) => {
        if (drag) panX = THREE.MathUtils.clamp(drag.pan - (e.clientX - drag.x) * .025, -maxPan(), maxPan());
        if (e.target === $('game')) point(e); else setHover(null);
    });
    $('game').addEventListener('pointerdown', (e) => { drag = { x: e.clientX, pan: panX }; point(e); });
    addEventListener('pointerup', () => { setTimeout(() => { drag = null; }); });
    addEventListener('pointercancel', () => { drag = null; });
    $('game').addEventListener('click', (e) => {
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
        renderer.setSize(Math.round(LINES * aspect), LINES, false);
        camera.aspect = aspect; camera.updateProjectionMatrix();
        panX = THREE.MathUtils.clamp(panX, -maxPan(), maxPan());
        braziers.forEach((b) => { b.position.x = b.userData.side * Math.min(5.2, 4.2 * aspect); });
    }
    addEventListener('resize', resize); resize();

    const ease = (k) => k * k * (3 - 2 * k), v = new THREE.Vector3();
    function placeCamera(now) {
        if (isInside) {
            // Far enough back to fit the room, looking down from above
            const halfWidth = aspect < 1.2 ? 5.5 : 9.8;
            const d = Math.max(26, halfWidth / (Math.tan(35 * Math.PI / 360) * aspect));
            camera.position.set(panX, d * .82, .9 + d * .57);
            camera.lookAt(panX, 0, .9);
            return;
        }
        const k = openedAt ? ease(Math.min(1, (now - openedAt) / 1.7)) : 0;
        doors.forEach((d, i) => { d.rotation.y = Math.min(1, k * 1.8) * 1.5 * (i ? -1 : 1) * -1; });
        camera.position.set(0, 3.2 - k * .8, 16 - k * 14.5);
        camera.lookAt(0, 3.9 - k * 1.5, -2);
    }

    // Yellow text over someone's head
    let shout = null, nextShout = 0;
    function updateShout(now) {
        if (now > nextShout) {
            const names = Object.keys(SHOUTS).filter((n) => npcs[n]);
            const name = names[Math.floor(Math.random() * names.length)], lines = SHOUTS[name];
            shout = { npc: npcs[name], until: now + 3 };
            $('shout').textContent = lines[Math.floor(Math.random() * lines.length)];
            nextShout = now + 6;
        }
        if (shout && now > shout.until) { shout = null; $('shout').textContent = ''; }
        if (shout) {
            shout.npc.g.getWorldPosition(v); v.y += shout.npc.height; v.project(camera);
            $('shout').style.transform = `translate(${Math.round((v.x + 1) / 2 * innerWidth)}px, ${Math.round((1 - v.y) / 2 * innerHeight)}px) translate(-50%, -100%)`;
        }
    }

    function frame() {
        const now = performance.now() / 1000;
        if (!calm) animations.forEach((fn) => fn(now));
        placeCamera(now);
        renderer.render(isInside ? inside : gate, camera);
        if (isInside) updateShout(now);
        requestAnimationFrame(frame);
    }
    frame();

    return {
        openDoors() { if (!calm) openedAt = performance.now() / 1000; },
        goInside() { isInside = true; nextShout = performance.now() / 1000 + 2; },
    };
}
})();
