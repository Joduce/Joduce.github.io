# Connecting Steam and Spotify to the tavern

Every 6 hours a GitHub Action asks Steam and Spotify what I've been into and saves the answer to
`live.json` on the `live-data` branch. The PC and the jukebox read that file.
The keys are stored as GitHub secrets. **Never put them in the code**: this repo is public.

Run all commands in this folder. You can set up one without the other.

## Steam
1. Get a key at https://steamcommunity.com/dev/apikey (for the domain, use `joduce.github.io`).
2. Find your SteamID, the 17-digit number: Steam > Account details, at the top.
3. In Steam > Edit Profile > Privacy Settings, set **My profile** and **Game details** to Public.
4. Save both. Each command asks you to paste the value:
   - `gh secret set STEAM_API_KEY`
   - `gh secret set STEAM_ID`

## Spotify (needs Premium)
1. Create an app at https://developer.spotify.com/dashboard. Pick **Web API** and use this Redirect URI:
   `http://127.0.0.1:8888/callback`
2. Run `node tools/spotify-login.mjs` and follow what it says.
3. Spotify logins expire after 6 months. GitHub emails you when that happens: run step 2 again.

## Get the data now
`gh workflow run live-data.yml`, wait a minute, then click the PC or jukebox.
Without this, it updates by itself every 6 hours.

GitHub turns off scheduled actions after 60 days without activity in the repo. If the data goes
stale, turn "Live data" back on in the repo's Actions tab.
