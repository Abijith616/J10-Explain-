Realistic Hilux models (2027-01-01), modelled in code from the user's photos. No third-party models.
- `new-hilux.js`: the 2026 truck. Its face is `front.js`, traced with the solved camera of "Real hilux 2026.png" (`photo.js`); wheels are `wheel26.js`. Same builder and controls as `../tools/hilux.js`.
- `old-hilux.js`: the 1988 truck, traced from "Top gear Original hilux.png"; approved 2027-01-01.
In a film: `const env = makeEnv(renderer); lightUp(truck, env)` (from `look.js`) gives only the trucks real reflections; the cartoon world is unaffected.
Options: old `{ red, bullBar, bar, plate }`, new `{ red, sportsBar }`. `userData.badges` lists lettering to hide. Build the viewer with `build.sh <folder with three + esbuild>`.
