// The little game running on the monitor of the login screen.
// Everything is drawn here with rectangles: no pictures needed. The canvas is 240x180 game pixels.
(() => {
    const canvas = document.getElementById('login-game'), ctx = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const W = 240, H = 180;
    const rect = (c, x, y, w, h, on = ctx) => { on.fillStyle = c; on.fillRect(Math.round(x), Math.round(y), w, h); };
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // same "random" map every time

    // Pictures made of letters: one letter = one pixel, looked up in COLORS. A dot is see-through
    const COLORS = { k: '#1c1714', s: '#e0a878', d: '#b57f55', g: '#23232b', w: '#f2efe2', b: '#2b2f3c', y: '#e8b83a', p: '#39415c', o: '#4a3524', r: '#b8382c', m: '#9aa2a8' };
    const HERO = ['..kkkkkk..', '.kkkkkkkk.', '.kkkkkkkk.', '.kssssssk.', '.sgwggwgs.', '.sgggsggs.', '..ssddss..', '..bbyybb..', '.bbbyybbb.', '.sbbbbbbs.', '.sbbyybbs.', '..pppppp..', '..pp..pp..'];
    const HERO_BACK = HERO.map((row, i) => i < 3 ? row : i < 7 ? '.kkkkkkkk.' : row.replace(/y/g, 'b'));
    function sprite(rows, x, y, flip) {
        rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') rect(COLORS[c], x + (flip ? row.length - 1 - i : i), y + j, 1, 1); }));
    }

    // ---------- THE MAP (drawn once) ----------
    const map = document.createElement('canvas'); map.width = W; map.height = H;
    const m = map.getContext('2d');
    rect('#4c8a3a', 0, 0, W, H, m);
    for (let i = 0; i < 900; i++) rect(['#457f35', '#569743', '#3f7631', '#5fa34a'][i % 4], rnd() * W, rnd() * H, 1 + (i % 3), 1, m);
    // Dirt path from the house to the pond
    const path = [[50, 62], [70, 74], [100, 80], [130, 82], [158, 80]];
    for (let i = 0; i < path.length - 1; i++) for (let t = 0; t < 1; t += .02) {
        const x = path[i][0] + (path[i + 1][0] - path[i][0]) * t, y = path[i][1] + (path[i + 1][1] - path[i][1]) * t;
        rect(['#a5834f', '#b18f5a', '#997846'][Math.floor(rnd() * 3)], x - 6 + rnd() * 4, y - 3 + rnd() * 3, 9, 6, m);
    }
    // Pond
    const inPond = (x, y) => ((x - 198) / 34) ** 2 + ((y - 76) / 22) ** 2;
    for (let y = 40; y < 112; y++) for (let x = 155; x < W; x++) {
        const d = inPond(x, y);
        if (d < 1.22) rect(d > 1 ? '#c9b478' : d > .72 ? '#4b9ac2' : '#3179a8', x, y, 1, 1, m);
    }
    // House
    rect('#2f5a26', 18, 60, 52, 5, m); rect('#8c7a62', 20, 34, 46, 28, m);
    for (let i = 0; i < 26; i++) rect(i % 2 ? '#9c8a70' : '#796950', 20 + rnd() * 40, 35 + Math.floor(rnd() * 9) * 3, 5, 2, m);
    for (let i = 0; i < 16; i++) rect(i % 3 ? '#9b3a2c' : '#7a2a20', 14 + i * .9, 34 - i, 58 - i * 1.8, 1, m);
    rect('#54361f', 45, 45, 11, 17, m); rect('#e8b83a', 53, 53, 1, 2, m); rect('#54361f', 26, 42, 12, 10, m); rect('#ffd76a', 27, 43, 10, 8, m); rect('#54361f', 31, 43, 1, 8, m);
    rect('#6f6a62', 56, 13, 7, 13, m);
    // Flowers
    for (let i = 0; i < 26; i++) { const x = rnd() * 150, y = 92 + rnd() * 80; rect(['#f2efe2', '#e8b83a', '#d8607a'][i % 3], x, y, 2, 2, m); rect('#fff6b0', x, y, 1, 1, m); }

    function tree(x, y, shake) {
        rect('#2f5a26', x - 9, y - 2, 19, 4); rect('#5d4027', x - 2, y - 12, 5, 13); rect('#7a5636', x - 2, y - 12, 2, 12);
        x += shake;
        for (const [c, dx, dy, w, h] of [['#1f4d22', -11, -27, 22, 15], ['#1f4d22', -8, -32, 16, 23], ['#2f6b2c', -10, -28, 18, 12], ['#2f6b2c', -7, -32, 12, 18], ['#45893a', -8, -28, 9, 7], ['#5fa34a', -6, -30, 5, 3]]) rect(c, x + dx, y + dy, w, h);
    }
    const TREES = [[92, 40], [112, 34], [8, 104], [146, 42], [168, 36], [228, 40], [28, 126], [222, 128], [130, 118]];

    // ---------- WHAT THE HERO DOES, over and over ----------
    // walk to x,y and then do something there for a while (time is in frames, 12 per second)
    const PLAN = [
        { x: 74, y: 78, act: 'rest', time: 14 },
        { x: 118, y: 80, act: 'none', time: 1 },
        { x: 158, y: 82, act: 'fish', time: 64 },
        { x: 120, y: 82, act: 'none', time: 1 },
        { x: 103, y: 43, act: 'chop', time: 44 },
        { x: 100, y: 78, act: 'none', time: 1 },
    ];
    let hero = { x: 118, y: 80, flip: false, back: false }, step = 2, wait = 0, frame = 0, xp = [];

    function update() {
        frame++;
        const goal = PLAN[step], dx = goal.x - hero.x, dy = goal.y - hero.y, far = Math.hypot(dx, dy);
        hero.walking = far > 1.2;
        if (hero.walking) {
            hero.x += dx / far * 1.2; hero.y += dy / far * 1.2;
            hero.flip = dx < 0; hero.back = Math.abs(dy) > Math.abs(dx) && dy < 0;
        } else {
            hero.back = false; hero.flip = goal.act === 'chop' ? true : false;
            if (++wait >= goal.time) {
                if (goal.act === 'fish' || goal.act === 'chop') xp.push({ x: hero.x, y: hero.y - 20, age: 0, text: goal.act === 'fish' ? '+20 xp' : '+25 xp' });
                wait = 0; step = (step + 1) % PLAN.length;
            }
        }
        xp.forEach((d) => { d.y -= .7; d.age++; });
        xp = xp.filter((d) => d.age < 24);
    }

    function drawHero() {
        const x = Math.round(hero.x) - 5, y = Math.round(hero.y) - 13, act = hero.walking ? 'walk' : PLAN[step].act;
        rect('rgba(20,40,16,.45)', x, y + 12, 10, 3);
        const bob = hero.walking && frame % 4 < 2 ? -1 : 0;
        sprite(hero.back ? HERO_BACK : HERO, x, y + bob, hero.flip);
        if (act === 'walk') rect('#4c8a3a', x + (frame % 6 < 3 ? 2 : 6), y + 12 + bob, 2, 1);
        if (act === 'fish') {
            const bobber = 60 + 22 * 1 + (frame % 10 < 5 ? 0 : 1);
            for (let i = 0; i < 12; i++) rect('#6b4a2b', x + 9 + i, y + 8 - i * .8, 1, 1);
            for (let i = 0; i < 9; i++) rect('rgba(240,240,240,.7)', x + 21 + i * .8, y + i * 1.5, 1, 1);
            rect('#e03c30', x + 28, bobber, 2, 2); rect('#fff', x + 28, bobber + 2, 2, 1);
        }
        if (act === 'chop') {
            const down = frame % 8 < 3;
            rect('#6b4a2b', down ? x - 4 : x - 1, down ? y + 8 : y - 1, down ? 6 : 1, down ? 1 : 8);
            rect('#c9d0d4', down ? x - 6 : x - 3, down ? y + 6 : y - 3, 3, 4);
        }
    }

    function draw() {
        ctx.drawImage(map, 0, 0);
        // Sparkles on the pond and smoke from the chimney
        for (let i = 0; i < 16; i++) {
            const x = 170 + (i * 37) % 58, y = 60 + (i * 23) % 34;
            if (inPond(x, y) < .8 && (frame + i * 5) % 26 < 9) rect('#9fd4ea', x + ((frame >> 3) % 3), y, 4, 1);
        }
        for (let i = 0; i < 4; i++) { const a = (frame + i * 12) % 48; rect(`rgba(225,225,220,${.5 - a / 100})`, 57 + Math.sin(a / 7 + i) * 3 + a / 8, 10 - a / 3, 3 + a / 12, 3 + a / 12); }
        const chopping = !hero.walking && PLAN[step].act === 'chop' && frame % 8 < 2;
        // Things lower on the screen are closer, so they get drawn last
        [...TREES.map(([x, y], i) => ({ y, draw: () => tree(x, y, i === 0 && chopping ? 1 : 0) })), { y: hero.y, draw: drawHero }]
            .sort((a, b) => a.y - b.y).forEach((t) => t.draw());
        ctx.font = "16px 'Login Bold', monospace";
        for (const d of xp) { ctx.fillStyle = '#000'; ctx.fillText(d.text, Math.round(d.x) - 19, Math.round(d.y) + 1); ctx.fillStyle = '#ffff00'; ctx.fillText(d.text, Math.round(d.x) - 20, Math.round(d.y)); }
    }

    draw();
    // Stops while you are in the tavern. Reduced motion: just one still picture
    if (!calm) setInterval(() => { if (document.hidden || document.body.classList.contains('in-tavern')) return; update(); draw(); }, 1000 / 12);
})();
