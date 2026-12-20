# Bigfoot Sports

Use Node.js 26. Run `node server.mjs` in this directory and open http://127.0.0.1:3000. No package install is needed to play. Opening index.html directly enables guest play only.

Tap the trophy to create an account or sign in. Tap once to drop and again near shoulder height to swing. Space and Enter also work. Guests keep a separate local best. Each account tracks rounds, wins and one personal best per event. The leaderboard shows the top 20 on this server.

The server listens on loopback. PORT defaults to 3000. DB_PATH defaults to scores.sqlite beside server.mjs. Keep this database private and persistent. Sessions last 30 days. For a shared instance, use an HTTPS reverse proxy and set ORIGIN to the exact public origin without a trailing slash. Only set `TRUSTED_PROXY_IP=127.0.0.1` when the trusted proxy is the sole upstream and overwrites X-Forwarded-For with the client address or appends the verified peer as the rightmost entry. Otherwise leave it unset. Registration and login share 20 attempts per address each minute. Login also allows 10 attempts per account per minute across all addresses, ignoring username case. Missing or invalid forwarded addresses use the socket peer.

## Accounts and results

Passwords are salted and hashed with scrypt. Existing hashes are upgraded on successful sign-in. Session cookies are HttpOnly and SameSite=Lax, with Secure enabled for the HTTPS origin. Registration, password hash upgrades and session rotation commit atomically. Signing in rotates the session. Signing out revokes it.

Only signed-in rounds enter the leaderboard. The browser sends the session-bound round ID and timed controls. The server runs the simulation at 120 Hz, calculates the outcome and updates the best score, rounds and wins together. Each round ID is valid once per session and event. Inputs are processed in memory. Previous client-reported scores remain in the legacy scores table and are excluded from verified rankings. This validates achievable outcomes but cannot distinguish automated input from human play.

Ranked rounds allow 256 control events and five minutes of simulated time from the first input. Server elapsed time since round issuance must cover the simulated duration within 250 ms. Requests are limited to 60 verification attempts per account per minute across sessions. A round ID expires one hour after issuance or on a server restart. Reopening the leaderboard does not extend an existing ticket. Reopen the leaderboard to refresh account state. The offline version keeps guest records on the device.

From the source folder run `npm test` to check physics and accounts. To rebuild game.js after editing source, run `npm ci` and `npm run build`.

The game starts with local daytime lighting. Tap the time button between rounds to cycle through Day, Sunset and Night. Your manual choice is saved on this device.

## Bigfoot Cup

Open **17 Games** and choose **Bigfoot Cup**. Play Squirrel Launch, Sky Rescue, High Jump, Kite Trek and Ridge Rally in order. Each win earns one point in the Cup. Choose Next after each result, even if you missed the goal. The Cup tally lasts for this run. Individual scores still count toward personal bests and leaderboards. Reloading or selecting a single event leaves the Cup.

## 17 Games

Open the yellow game menu to switch sports. Selecting a sport starts a fresh round. Reach the goal shown on the menu to win. Your personal best is saved even if you miss the goal. Tap the playfield, press Space or use the action button.

| Sport | How to play |
| --- | --- |
| Squirrel Launch | Drop, swing near shoulder height, then tap Tail Flick at the peak for extra distance. |
| Sky Rescue | Bounce the squirrel, then tap ahead of it to aim a snowball. Fire or Space aims at the gold ring. Land near the middle of the net for up to 100 points per rescue. |
| Ridge Rally | Take four drives from consecutive landings. Lock the launch angle, then choose the power. Clear red posts and land on teal springs to gain distance. |
| Lantern Rush | Fire when the guide turns gold. Chain hits for bonus points. |
| Kite Trek | Toss when the ring turns green to catch the jay. A flap costs 30% energy. Descend or collect crystals to recharge. |
| Pine Golf | Lock angle and power. Fly through the ring and land on the green to bank up to 25 bonus points. |
| Bigfoot Dash | Tap when the arrows over a bird turn green. Chain lifts to fly 120 metres. |
| High Jump | Hold Jump until the ring turns gold and release. A quick tap also launches. Ride the animal boosts up the cliff. Tap to drop above the next animal. Centre hits add height to the summit jump. |
| Trampoline | Boost just before each trampoline landing. |
| Cloud Climb | Jump when the next cloud turns green. |
| Cliff Dive | Lock the squirrel upright after full flips. |
| Hurdle Dash | Jump over the barriers. |
| Sky Rings | Flap to fly through the rings. |
| Ski Slalom | Switch lanes to avoid the fences. |
| Snowball Strike | Strike when the dot lines up with the bullseye. |
| Ice Curling | Brake early so the stone coasts onto the target. |
| Acorn Hoops | Drop the acorn ahead of the moving basket. |

## Bigfoot artwork

The playable model is built by bigfoot.js. After mesh edits, run `node export-character.mjs` with the project dependencies installed, then `blender -b --factory-startup --python-exit-code 1 --python bake-character.py` from the project directory with Blender 5.3. This updates occlusion.js, the editable 61-frame Bigfoot.blend scene and bigfoot-studio.png. Run `npm run build` to bundle the updated shading. Blender scene edits do not automatically transfer to the game. The web renderer uses baked shading and a procedural knit shader. The motion preview slows the swing for inspection.

## Rendering and tests

Touch-first devices start in performance mode. At the bottom of the sport picker, switch modes to reload the current game. Use `?detail=fast` or `?detail=full` before the event fragment to link to a specific mode. Keep engine.js, game.js and the sports/ directory together. Squirrel Launch starts immediately. Selecting another event loads its family once per page, including when opening index.html offline.

Use `npm run dev` for incremental gameplay builds, `npm run game` for a single gameplay build and `npm run build` for the renderer, startup code, all five event bundles and the server verifier. When using another Three.js export, add it to renderer.js and rebuild both. Rebuild both after a Three.js upgrade.

The optional browser checks use Playwright with Chromium. With Chromium installed for Playwright, run `npm run test:browser` and `npm run benchmark`. Both start a temporary server with an in-memory database. Browser tests pace online submissions to the duration of each simulated round and also check session expiry and registration during a sport change. See PERFORMANCE.md for the original comparison.

## Event references

The [series overview](https://www.yetisports.org/) and [gameplay walkthrough](https://www.maxiorel.cz/jak-zahnat-nudu-aneb-hrajeme-si-s-yetisports) describe the first five events. Bigfoot Sports uses its own characters, courses and scoring.

| Reference | Core skill | Bigfoot Sports |
| --- | --- | --- |
| Pingu Throw | Time a swing for distance | Squirrel Launch |
| Orca Slap | Redirect an airborne target with a snowball | Sky Rescue |
| Seal Bounce | Climb with boosts from cliff animals | High Jump |
| Albatros Overload | Manage limited lift over distance | Kite Trek uses crystals to refill lift. Bigfoot Dash uses bird assists. |
| Flamingo Drive | Set angle and power around obstacles | Ridge Rally measures total distance across four drives. |

## License

Bigfoot Sports code is released under the [MIT License](LICENSE). The bundled renderer includes [Three.js](three-license.txt) under MIT. The [Lilita One font](font-license.txt) is distributed under the SIL Open Font License 1.1.
