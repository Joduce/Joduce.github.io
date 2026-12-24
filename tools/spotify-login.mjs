// Connects your Spotify to the jukebox. Run it on your computer:  node tools/spotify-login.mjs
// What you paste shows in your terminal, so do not share your screen. The keys go straight into your GitHub repo's
// secrets using the "gh" command. Spotify logins last 6 months, then run this again.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';

const REDIRECT = 'http://127.0.0.1:8888/callback';
const ask = createInterface({ input: process.stdin, output: process.stdout });
const id = (await ask.question('Spotify Client ID: ')).trim();
const secret = (await ask.question('Spotify Client Secret: ')).trim();
ask.close();
if (!id || !secret) { console.error('Both are needed.'); process.exit(1); }

const state = randomBytes(16).toString('hex');
console.log('\nOpen this link and click Agree:\n\nhttps://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: id, response_type: 'code', redirect_uri: REDIRECT, scope: 'user-top-read', state }) + '\n');

const code = await new Promise((done, fail) => {
    const server = createServer((req, res) => {
        const url = new URL(req.url, REDIRECT);
        if (url.pathname !== '/callback') return res.writeHead(404).end();
        const ok = url.searchParams.get('state') === state && url.searchParams.get('code');
        res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/plain' }).end(ok ? 'Done! You can close this tab.' : 'That did not work. Try again from the terminal.');
        server.close(); server.closeAllConnections?.();
        if (ok) done(ok); else fail(new Error('Spotify did not approve the login.'));
    }).listen(8888, '127.0.0.1');
});

const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64') },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
});
if (!r.ok) { console.error(`Spotify answered ${r.status}. Check the Client ID, Secret and Redirect URI.`); process.exit(1); }
const { refresh_token } = await r.json();

for (const [name, value] of Object.entries({ SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh_token })) {
    const saved = spawnSync('gh', ['secret', 'set', name], { input: value, stdio: ['pipe', 'inherit', 'inherit'] });
    if (saved.status !== 0) { console.error(`Could not save ${name}. Is "gh" logged in?`); process.exit(1); }
}
console.log('\nSaved. Now run:  gh workflow run live-data.yml');
