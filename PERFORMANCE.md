# Bigfoot Sports performance checks

## Rendering

Run `npm run benchmark` with the project dependencies and Playwright Chromium installed. The benchmark uses SwiftShader with mobile touch emulation at 390 × 844 CSS pixels and device scale factor 2. The measured drawing buffer was 588 × 1274. These measurements do not predict frame rates, thermal behavior or battery life on physical phones.

The table reports one run against the 17-event build with server-verified scoring. Each scene gets five warm-up frames, a start sequence and 24 measured frames. Timings include a single-pixel WebGL readback to force frame completion. The median averages the two middle timings. The 90th percentile uses the 22nd sorted sample.

| Game | Median (ms) | p90 (ms) | Mean submitted triangles per frame |
|---|---:|---:|---:|
| Squirrel Launch | 9.75 | 11.20 | 25,931 |
| Bigfoot Dash | 10.30 | 11.00 | 46,660 |
| High Jump | 13.90 | 14.40 | 58,561 |
| Kite Trek | 9.35 | 9.80 | 33,091 |

Kite Trek waits for the pickup cue and tosses the squirrel. Timing starts only after the lift control appears and the distance is positive. The benchmark fails if the bird is missed or flight stops. Both verification runs advanced from 3.3 m to 5.9 m. This samples early flight only. The previous benchmark could measure a failed toss at 0 m, so its aggregate speedup is unsuitable for comparison.

## Historical JavaScript and build measurements

These figures predate the 17-event build and lazy event bundles. The benchmark prints current JavaScript response sizes on each run.

| Measurement | Original | Updated |
|---|---:|---:|
| Minified JavaScript, bytes | 691,396 | 650,679 |
| First local HTTP JavaScript response bodies, bytes | 691,396 | 181,169 |
| Unchanged reload JavaScript response bodies, bytes | 691,396 | 0 |
| Full esbuild CLI, median of 21 runs | 43.62 ms | 50.77 ms |
| Gameplay-only CLI, median of 21 runs | 43.62 ms | 8.20 ms |
| Incremental rebuild, median of 41 edits | 41.51 ms | 3.71 ms |

The updated transfer includes 128,277 bytes for engine.js and 52,892 bytes for game.js with Brotli. Reloads still send cache-validation requests. The raw size reduction is 5.9%. Transfer savings include enabling compression on the local server. esbuild 0.25.10 timings exclude npm startup and watch debounce. The incremental test used a kept-alive esbuild context with a changed statement in main.js for each rebuild. Rebuilding the renderer and game separately adds a second process to a clean build.

## Functional coverage

All 17 games completed a round, displayed results, and returned to a playable state. The browser test exercises both wins and losses. Other checks included 175 launch heights, account and score handling, session revocation, per-event rankings, gzip and Brotli round trips, cache validation, a signed-in mobile round, offline touch input, rotation and replay. No physical device testing was performed.
