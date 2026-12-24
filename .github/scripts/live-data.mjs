// Runs on GitHub (see .github/workflows/live-data.yml). Writes live.json with:
//   games:  Steam games played in the last 2 weeks, most played first
//   tracks: top Spotify songs of the last 4 weeks
// Only these public-safe fields are saved, never any keys.
import { writeFile } from 'node:fs/promises';

const env = process.env;
const OLD = `https://raw.githubusercontent.com/${env.GITHUB_REPOSITORY}/live-data/live.json`;
let failed = false;

async function getJson(name, url, options) {
    const r = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`${name} answered ${r.status}`);   // never print the url: it can hold a key
    return r.json();
}

async function steam() {
    const q = new URLSearchParams({ key: env.STEAM_API_KEY, steamid: env.STEAM_ID, format: 'json' });
    const data = await getJson('Steam', `https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?${q}`);
    return (data.response?.games ?? [])
        .filter((g) => g.name)
        .sort((a, b) => b.playtime_2weeks - a.playtime_2weeks)
        .slice(0, 3)
        .map((g) => ({ name: g.name, hours: Math.round(g.playtime_2weeks / 6) / 10, url: `https://store.steampowered.com/app/${g.appid}` }));
}

async function spotify() {
    const login = Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString('base64');
    const token = await getJson('Spotify login (if this is 400, run tools/spotify-login.mjs again)', 'https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { Authorization: `Basic ${login}` },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.SPOTIFY_REFRESH_TOKEN }),
    });
    const top = await getJson('Spotify', 'https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=5',
        { headers: { Authorization: `Bearer ${token.access_token}` } });
    return top.items.map((t) => ({ name: t.name, artists: t.artists.map((a) => a.name).join(', '), url: t.external_urls.spotify }));
}

// If one of them fails, keep what we had last time
const old = await fetch(OLD).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const live = { games: old.games ?? [], tracks: old.tracks ?? [] };
async function update(field, job, keys) {
    if (!keys.every((k) => env[k])) return console.log(`${field}: skipped, not set up yet`);
    try { live[field] = await job(); console.log(`${field}: ${live[field].length} found`); }
    catch (err) { failed = true; console.error(`${field}: ${err.message}`); }
}
await update('games', steam, ['STEAM_API_KEY', 'STEAM_ID']);
await update('tracks', spotify, ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REFRESH_TOKEN']);

await writeFile('live.json', JSON.stringify({ updated: new Date().toISOString(), ...live }, null, 2));
if (failed) process.exitCode = 1;
