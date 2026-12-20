# Bigfoot Sports performance checks

## Rendering

Chromium with SwiftShader, mobile touch emulation, 390 × 844 CSS pixels at device scale factor 2. Both versions used a 588 × 1274 drawing buffer. The original used antialiasing and dynamic shadow maps. The updated mobile default uses lower mesh density, contact shadows, and no multisampling on high-density screens. Full detail is available from the game picker.

Each scene had five warm-up frames followed by a fixed input sequence and 24 measured active frames. A single-pixel WebGL readback forced completion of each frame. Times include that readback. The table shows the median and 90th percentile in milliseconds and the mean submitted triangle count per frame, including shadow passes. These are software-renderer measurements. They do not predict physical phone FPS, thermal behavior, or battery life.

| Game | Original median | Fast median | Original p90 | Fast p90 | Original triangles | Fast triangles |
|---|---:|---:|---:|---:|---:|---:|
| Squirrel Launch | 30.1 | 9.6 | 34.5 | 10.2 | 107,708 | 25,931 |
| Bigfoot Dash | 49.3 | 10.3 | 53.0 | 10.9 | 264,416 | 46,660 |
| High Jump | 61.1 | 13.8 | 62.1 | 14.1 | 285,076 | 58,561 |
| Kite Trek | 50.0 | 10.2 | 52.8 | 11.0 | 261,942 | 44,614 |

The ratio of the sums of median frame times is 190.5 / 43.9 = 4.34×. The ratio of summed triangle counts is 5.23×, or 80.9% fewer triangles. Splitting scenery into sections improved culling but increased draw calls in three of the four scenes.

## JavaScript and builds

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

All 15 games completed a round, displayed results, and returned to a playable state. The browser test exercises both wins and losses. Other checks included 175 launch heights, account and score handling, session revocation, per-event rankings, gzip and Brotli round trips, cache validation, a signed-in mobile round, offline touch input, rotation and replay. No physical device testing was performed.
