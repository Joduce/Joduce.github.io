// The little game running on the monitor of the login screen: a dungeon crawler that plays itself.
// Three waves, then a boss, then loot, then it starts again.
// Everything is drawn here with rectangles: no pictures needed. The canvas is 240x180 game pixels.
(() => {
    const canvas = document.getElementById('login-game'), ctx = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const W = 240, H = 180, FPS = 15;
    const TOP = 50, BOTTOM = 84, LEFT = 24, RIGHT = 216;   // where characters can walk (the chat box covers the rest)
    const rect = (c, x, y, w, h, on = ctx) => { on.fillStyle = c; on.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ---------- THE ROOM (drawn once) ----------
    const room = document.createElement('canvas'); room.width = W; room.height = H;
    const m = room.getContext('2d');
    rect('#1b2233', 0, 0, W, H, m);
    for (let y = 36, row = 0; y < H; y += 16, row++) for (let x = -4, col = 0; x < W; x += 24, col++) {   // big floor tiles, two shades
        rect((row + col) % 2 ? '#4a5a76' : '#43526d', x, y, 24, 16, m);
        rect('#556684', x, y, 24, 1, m); rect('#3c4a63', x, y + 15, 24, 1, m); rect('#3c4a63', x + 23, y, 1, 16, m);
        for (let i = 0; i < 3; i++) rect('#3f4d67', x + 3 + rnd() * 16, y + 3 + rnd() * 9, 1 + rnd() * 3, 1, m);
    }
    for (let y = 0; y < 34; y += 7) for (let x = -14; x < W; x += 16) {    // back wall
        rect(['#2c3650', '#313c58', '#283149'][Math.floor(rnd() * 3)], x + (y / 7 % 2) * 8 + 1, y + 1, 15, 6, m);
    }
    rect('#161c2b', 0, 33, W, 4, m); rect('#54658a', 0, 32, W, 1, m);
    for (const x of [24, 78, 154, 208]) {                                  // pillars
        rect('#5c6d90', x - 6, 0, 12, 36, m); rect('#7a8cb0', x - 6, 0, 3, 36, m); rect('#3d4a68', x + 3, 0, 3, 36, m); rect('#6b7da2', x - 8, 34, 16, 5, m); rect('#3d4a68', x - 8, 38, 16, 1, m);
    }
    for (const x of [42, 190]) { rect('#4a1f63', x, 4, 16, 20, m); rect('#6d2f8f', x + 2, 4, 12, 18, m); rect('#e0b64a', x + 6, 9, 4, 6, m); rect('#6d2f8f', x + 6, 24, 4, 3, m); }
    rect('#0b0e18', 102, 6, 36, 29, m); rect('#7a8cb0', 99, 4, 3, 31, m); rect('#7a8cb0', 138, 4, 3, 31, m); rect('#7a8cb0', 99, 2, 42, 3, m);   // gate
    for (let x = 106; x < 138; x += 7) rect('#2a3044', x, 6, 2, 29, m);

    // ---------- BLOCKY CHARACTERS (x,y = between the feet, s = size) ----------
    function person(o) {
        const s = o.s || 1, step = o.moving ? Math.sin(clock * .9) * 2 : 0, face = o.flip ? -1 : 1, hurt = o.hit > 0;
        const part = (c, x, y, w, h) => rect(hurt ? '#ffffff' : c, o.x + (face > 0 ? x : -x - w) * s, o.y + y * s, w * s, h * s);
        rect('rgba(5,8,18,.45)', o.x - 7 * s, o.y - 1, 14 * s, 3);
        part(o.pants, -4, -6 - Math.max(0, step), 4, 6); part(o.pants2, 0, -6 - Math.max(0, -step), 4, 6);
        part(o.armor, -5, -14, 10, 8); part(o.trim, -5, -14, 10, 2); part(o.trim, -1, -12, 2, 5);
        part(o.arm, -8, -14, 3, 8);
        part(o.skin, -4, -22, 8, 8);
        if (o.hero) {   // me: dark hair and glasses
            part('#1c1714', -5, -25, 10, 4); part('#1c1714', -5, -22, 2, 4);
            part('#15151c', -2, -19, 3, 3); part('#15151c', 2, -19, 3, 3); part('#15151c', 1, -18, 1, 1); part('#dff4ff', -1, -18, 1, 1); part('#dff4ff', 3, -18, 1, 1);
        } else {
            part(o.eyes, 0, -19, 2, 2); part(o.eyes, 3, -19, 1, 2);
            if (o.boss) { part('#e0b64a', -5, -25, 10, 3); for (const x of [-5, -1, 3]) part('#e0b64a', x, -28, 2, 3); part('#ff4a4a', -1, -25, 2, 2); }
            else part(o.trim, -4, -23, 8, 2);
        }
        // Weapon arm: up while waiting, swung forward right after a hit
        if (o.swing > 3) { part(o.arm, 5, -13, 6, 3); part(o.blade, 11, -13, 11, 2); part('#fff', 11, -13, 11, 1); }
        else { part(o.arm, 5, -14, 3, 7); part(o.blade, 6, -26, 2, 13); part('#fff', 6, -26, 1, 13); part(o.trim, 4, -14, 6, 1); }
    }
    function healthBar(o, w) {
        const x = o.x - w / 2, y = o.y - 27 * (o.s || 1) - (o.boss ? 5 : 2);
        rect('#0b0e18', x - 1, y - 1, w + 2, 4); rect('#5a1220', x, y, w, 2); rect(o.boss ? '#ff5a3c' : '#e8364a', x, y, Math.ceil(w * Math.max(0, o.hp) / o.max), 2);
    }
    // A ring on the floor, squashed because we look at it from an angle
    function ring(x, y, r, color, fill) {
        ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, 7);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // ---------- THE FIGHT ----------
    const WAVES = [3, 4, 4, 'boss'];
    let clock = 0, wave = -1, pause = 8, hero, foes, zones, sparks, words, chest;
    function restart() {
        hero = { hero: true, x: 60, y: 70, hp: 100, max: 100, skin: '#e0a878', armor: '#2b2f3c', trim: '#e8b83a', arm: '#39415c', pants: '#1d212c', pants2: '#262b39', blade: '#5fe6ff', swing: 0, hit: 0, spell: 40 };
        foes = []; zones = []; sparks = []; words = []; chest = null; wave = -1; pause = 8;
    }
    const say = (text, x, y, color, life = 14) => words.push({ text, x: clamp(x, 24, W - 24), y: Math.max(y, 46), color, life, max: life });
    function burst(x, y, colors, n) { for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (rnd() - .5) * 6, vy: -rnd() * 4, life: 6 + rnd() * 8, color: colors[i % colors.length] }); }
    function nextWave() {
        wave++;
        if (WAVES[wave] === 'boss') {
            foes.push({ boss: true, s: 1.7, x: 176, y: 74, hp: 620, max: 620, skin: '#7c5cc4', armor: '#3a1a52', trim: '#e0b64a', arm: '#5b3a92', pants: '#241034', pants2: '#2d1540', eyes: '#ff4a4a', blade: '#ff6a4a', swing: 0, hit: 0, timer: 22 });
            burst(176, 60, ['#ff6a4a', '#b07cff', '#ffd76a'], 26);
        } else for (let i = 0; i < WAVES[wave]; i++) {
            const foe = { x: 150 + rnd() * 60, y: TOP + 2 + i * 9, hp: 90, max: 90, swing: 0, hit: 0, timer: 10 + rnd() * 20 };
            Object.assign(foe, wave % 2
                ? { skin: '#6fae5a', armor: '#5a3f2a', trim: '#8a6238', arm: '#6fae5a', pants: '#3a2a1c', pants2: '#453222', eyes: '#ffe04a', blade: '#b9c2c8' }
                : { skin: '#d9d6c4', armor: '#6d6a60', trim: '#4c4a44', arm: '#d9d6c4', pants: '#b9b6a4', pants2: '#c9c6b4', eyes: '#d02a2a', blade: '#a7b4c4' });
            foes.push(foe); burst(foe.x, foe.y - 10, ['#8f6cff', '#5a3fb0'], 8);
        }
    }
    function damage(foe, amount, color) {
        foe.hp -= amount; foe.hit = 2;
        say(String(amount), foe.x + rnd() * 10 - 5, foe.y - 24 * (foe.s || 1), color);
        if (foe.hp <= 0) burst(foe.x, foe.y - 10, foe.boss ? ['#ffd76a', '#ff6a4a', '#b07cff', '#fff'] : ['#e8e4ff', '#8f6cff'], foe.boss ? 50 : 12);
    }
    // Take one step toward (or, with a minus speed, away from) a spot. The room is flatter than it is wide
    function walk(o, x, y, speed) {
        const dx = x - o.x, dy = y - o.y, far = Math.hypot(dx, dy) || 1;
        o.x = clamp(o.x + dx / far * speed, LEFT, RIGHT); o.y = clamp(o.y + dy / far * speed, TOP, BOTTOM);
        o.moving = true;
    }
    const inZone = (o, z, extra = 0) => Math.hypot(o.x - z.x, (o.y - z.y) * 2) < z.r + extra;

    function update() {
        clock++;
        for (const o of [hero, ...foes]) { o.moving = false; o.swing = Math.max(0, o.swing - 1); o.hit = Math.max(0, o.hit - 1); }
        hero.spell--; hero.hp = Math.min(hero.max, hero.hp + .25);

        if (!foes.length && !chest && --pause <= 0) nextWave();
        const near = foes.slice().sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y))[0];
        const danger = zones.find((z) => z.bad && inZone(hero, z, 6));
        if (danger) {   // get out of the red circle
            let side = hero.x >= danger.x ? 1 : -1;
            if (hero.x + side * 40 < LEFT || hero.x + side * 40 > RIGHT) side = -side;   // no room that way
            walk(hero, hero.x + side * 40, hero.y, 3.4); hero.flip = near ? near.x < hero.x : hero.flip;
        } else if (near) {
            const reach = near.boss ? 27 : 19, side = near.x > hero.x ? -1 : 1;
            hero.flip = near.x < hero.x;
            if (Math.abs(near.x - hero.x) > reach + 3 || Math.abs(near.y - hero.y) > 4) walk(hero, near.x + side * reach, near.y + 1, 2.6);
            else if (!hero.swing) { hero.swing = 7; damage(near, 24 + Math.floor(rnd() * 22), '#ffffff'); }
            if (hero.spell <= 0 && Math.abs(near.x - hero.x) < 80) { hero.spell = 62; zones.push({ x: near.x, y: near.y, r: 38, life: 9, max: 9 }); }
        } else if (chest) {
            if (Math.abs(chest.x - hero.x) > 18) { walk(hero, chest.x - 16, chest.y + 2, 2.4); hero.flip = false; }
            else if (!chest.open) { chest.open = 1; burst(chest.x, chest.y - 8, ['#ffd76a', '#ff9d2e', '#fff'], 40); say('Legendary!', chest.x, chest.y - 26, '#ffb52e', 44); }
            else if (++chest.open > 60) restart();
        } else if (hero.x > 70) { walk(hero, 64, 70, 2); hero.flip = true; }

        for (const foe of foes) {
            const dx = hero.x - foe.x, reach = foe.boss ? 27 : 19;
            foe.flip = dx < 0; foe.timer--;
            if (Math.abs(dx) > reach || Math.abs(hero.y - foe.y) > 8) walk(foe, hero.x + (dx > 0 ? -reach : reach), hero.y, foe.boss ? .7 : 1.1);
            else if (foe.timer <= 0 && !foe.boss) { foe.swing = 7; foe.timer = 22 + rnd() * 16; hero.hp = Math.max(18, hero.hp - 7); hero.hit = 1; }
            if (foe.boss && foe.timer <= 0) { foe.timer = 40; foe.swing = 10; zones.push({ bad: true, x: hero.x, y: hero.y, r: 34, life: 17, max: 17 }); }
            for (const other of foes) if (other !== foe && Math.hypot(foe.x - other.x, foe.y - other.y) < 13) walk(foe, other.x, other.y + (foe.y >= other.y ? -.5 : .5), -1);
        }
        for (const z of zones) if (--z.life === 0) {
            burst(z.x, z.y, z.bad ? ['#ff4a3a', '#ffb03a'] : ['#5fe6ff', '#fff', '#8f9cff'], 26); z.boom = 4;
            if (!z.bad) foes.forEach((foe) => { if (inZone(foe, z, 8)) damage(foe, 58 + Math.floor(rnd() * 30), '#5fe6ff'); });
            else if (inZone(hero, z)) { hero.hp = Math.max(18, hero.hp - 24); hero.hit = 3; }
        }
        zones = zones.filter((z) => z.life > 0 || --z.boom > 0);
        const before = foes.length, bossDied = foes.some((foe) => foe.boss && foe.hp <= 0);
        foes = foes.filter((foe) => foe.hp > 0);
        if (before && !foes.length) pause = 16;
        if (bossDied) { chest = { x: 128, y: 68, open: 0 }; zones = []; }
        for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .5; s.life--; }
        sparks = sparks.filter((s) => s.life > 0);
        for (const w of words) { w.y = Math.max(34, w.y - (w.max > 20 ? .15 : .9)); w.life--; }
        words = words.filter((w) => w.life > 0);
    }

    // ---------- DRAWING ----------
    function draw() {
        ctx.drawImage(room, 0, 0);
        for (const x of [24, 78, 154, 208]) {   // blue torches
            const f = (clock + x) % 4;
            ctx.fillStyle = 'rgba(90,220,255,.10)'; ctx.beginPath(); ctx.arc(x, 14, 15 + f, 0, 7); ctx.fill();
            rect('#2a2320', x - 1, 16, 3, 7); rect('#2f9fe0', x - 2, 10 - f % 2, 5, 7 + f % 2); rect('#a8f4ff', x - 1, 12, 3, 4);
        }
        if (wave >= 0 && WAVES[wave] === 'boss' && foes.length) { ctx.fillStyle = `rgba(170,60,255,${.25 + .1 * Math.sin(clock / 3)})`; ctx.fillRect(102, 6, 36, 29); }
        for (const z of zones) {
            const grow = 1 - z.life / z.max;
            if (z.boom) ring(z.x, z.y, z.r + 3, '#fff', z.bad ? 'rgba(255,120,60,.7)' : 'rgba(130,235,255,.7)');
            else if (z.bad) { ring(z.x, z.y, z.r, '#ff3a3a', 'rgba(255,40,40,.28)'); ring(z.x, z.y, z.r * grow, '#ff6a5a', 'rgba(255,40,40,.38)'); }
            else { ring(z.x, z.y, z.r, '#5fe6ff', 'rgba(80,210,255,.25)'); ring(z.x, z.y, z.r * (1 - grow), '#fff'); }
        }
        const things = [hero, ...foes].map((o) => ({ y: o.y, draw: () => { person(o); if (!o.hero) healthBar(o, o.boss ? 44 : 16); } }));
        if (chest) things.push({ y: chest.y, draw: () => {
            const { x, y, open } = chest;
            if (open) { ctx.fillStyle = 'rgba(255,190,60,.22)'; ctx.beginPath(); ctx.moveTo(x - 7, y - 9); ctx.lineTo(x - 18, 0); ctx.lineTo(x + 18, 0); ctx.lineTo(x + 7, y - 9); ctx.fill(); }
            rect('rgba(5,8,18,.45)', x - 11, y - 1, 22, 3); rect('#7a4a22', x - 9, y - 10, 18, 10); rect('#e0b64a', x - 9, y - 10, 18, 2); rect('#e0b64a', x - 2, y - 8, 4, 4);
            rect(open ? '#ffe9a0' : '#93602f', x - 9, y - 14, 18, 4); if (open) rect('#93602f', x - 9, y - 19, 18, 4);
        } });
        things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
        for (const s of sparks) rect(s.color, s.x, s.y, 2, 2);
        // My health, in the corner
        rect('#0b0e18', 9, 21, 40, 6); rect('#3d1420', 10, 22, 38, 4); rect('#43d65a', 10, 22, 38 * hero.hp / hero.max, 4); rect('#a6ffb0', 10, 22, 38 * hero.hp / hero.max, 1);
        ctx.font = "16px 'Login Bold', monospace"; ctx.textAlign = 'center';
        for (const w of words) { ctx.fillStyle = '#000'; ctx.fillText(w.text, Math.round(w.x) + 1, Math.round(w.y) + 1); ctx.fillStyle = w.color; ctx.fillText(w.text, Math.round(w.x), Math.round(w.y)); }
    }

    restart();
    for (let i = 0; i < 45; i++) update();   // start in the middle of the action
    draw();
    // Stops while you are in the tavern. Reduced motion: just one still picture
    if (!calm) setInterval(() => { if (document.hidden || document.body.classList.contains('in-tavern')) return; update(); draw(); }, 1000 / FPS);
})();
