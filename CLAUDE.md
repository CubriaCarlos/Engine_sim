# Engine simulator

Interactive 3D engines on a bench: Honda CB500 (twin), CBR600F3 (four), CBF600N (the same four, softer), VTR1000F (V-twin), VFR800 VTEC (V4, injected) and
PS125i (scooter, injected, belt drive). The user runs one, strips it, mis-adjusts it, and hears, feels and sees the result.
The page opens on the CB500; the picker or `?engine=<id>` changes it.
The five bikes ride through all their gears, with gearbox, chain and back wheel drawn and turning. The scooter has a belt.

Read `docs/STATUS.md` first: what works, what is estimated, known gaps, what is next.
`docs/SOURCES.md` has the factory figures and where each came from.

## Commands
- `npm run dev` – dev server
- `npm run build` – typecheck + single self-contained `dist/index.html` (opens from disk, no server).
  `.github/workflows/pages.yml` runs it on every push to `main` and publishes the result at https://cubriacarlos.github.io/Engine_sim/
- `npm test` – physics, riding, geometry and diagnosis tests on every engine side by side, about 50 s. `npm test -- --project vfr800`
  runs one engine. Vitest fails to load if the shell's
  folder is spelt with a lowercase `c:`
- `bash tools/probe.sh idle cold power faults heat` – prints engine behaviour, cases run in parallel
- `bash tools/run.sh idle ok sync boot` – 25 s of idle under each fault: stalls, range, mixture
- `bash tools/run.sh render-audio <dir>` – WAVs of idle, 4000, WOT, loose valves, blips, starting
- Put `ENGINE=cbr600f3` in front of `probe.sh` or `run.sh` for another engine. Without it they use the CB500
- `bash tools/run.sh replay <speeds.json> <out.wav> [tensioner wear] [loose:1in:0.42 ...]` – rides an engine through a list of speeds and records it
- `node tools/drive.mjs <url> <outDir> <steps.json> [WxH]` – drives the page in Chrome and screenshots it.
  Step format is in the file's first line. Also takes a `file:///.../dist/index.html` URL, and `?engine=<id>` on either
- `node tools/check-sound.mjs [url] [chrome|edge]` – fails if the built page is silent. Run it after every build that touches
  audio or Vite config, once per engine, one at a time: on a busy machine the starter is not held long enough and it
  reports 0 rpm. Never add relaxed autoplay or file-access flags to it: they once hid a silent build
- `node tools/shoot.mjs <outDir> <jobs.json> "http://localhost:<port>/tools/shot.html?engine=<id>"` – bare geometry, no UI.
  Camera positions are in hundreds of mm, as in `src/ui/views.ts`. `{"view": "xray"}` uses one of the page's own

## Layout
- `src/engines/<id>/` – everything that belongs to one engine: `spec.ts` (physics data), `layout.ts` (coordinates),
  `index.ts` (picker label, part wording, views, builders) and, if it needs drawings of its own, `parts.ts`.
  `cbf600n` has the F3's castings: it starts from `F3_BASICS`, `f3Shapes` and `F3_TEXT`, so a change to those reaches both
- `src/engines/specs.ts` – `SPECS`, physics only, for tests and command-line tools. `src/engines/index.ts` – `ENGINES`,
  the full models for the page. TypeScript complains if an engine is in one and not the other
- `src/sim/` – pure physics, no DOM and no Three.js, any number of cylinders. `spec.ts` says what an engine must supply;
  `engine.ts` steps at most one crank degree at a time; `tune.ts` holds controls, adjustments and the `FAULTS` registry;
  `chain.ts` finds where a slack cam chain snaps tight; `diagnose.ts` turns state into symptoms; `rider.ts` works throttle, clutch and gear pedal between the keys and the engine
- `src/audio/` – `synth.ts` (DSP, pure), `worklet.ts` (wrapper), `state.ts` (Engine → SynthState), `player.ts`
- `src/scene/` – geometry and strip-down, shared by all engines. `assembly.ts` is the part registry, `model.ts` the
  `BUILDERS` that draw the parts, `layout.ts` what an engine's coordinates must cover, `flows.ts` the coloured particles.
  `injection.ts` (throttle bodies) and `vee.ts` (airbox in the valley, side radiators) are builders an engine can swap in.
  `gearbox.ts` works the whole box out from the tooth counts and `L.GEARBOX`, `rear.ts` the chain, wheel and swingarm from
  `spec.chain`, `spec.tyre` and `L.REAR`, `pedals.ts` the gear and brake pedals from the same
- `src/bench.ts` – joins physics and model: slowed-down picture, vibration, which missing part disables what
- `src/ui/` – panels. Registries: `adjusters.ts` (everything tunable), `views.ts` (camera presets)
- `src/main.ts` – page assembly, picking, main loop

## Conventions
- Sim is SI units; valve lash and cam lift are mm. Scene is mm: X forward, Y up, Z to the rider's right.
- `theta` 0..720°, 0 = firing TDC of cylinder 1. `spec.fireAt` says when each of the others fires, and its crank
  pin trails cylinder 1's by the same angle. On a V add cylinder 1's lean less its own.
- An inline engine is one row. On a V, `spec.vee` leans each cylinder and `a.banks` holds a `Bank` per row. Parts built in a bank get ids
  like `head.front`; `a.named('head')` finds them all, and wording can target `head` or `head.front`.
- What an engine has is what its `spec` has: `jets` or `injection`, `clutch` and `gears` or `cvt`, `vtec`, `teeth.balancer`. Test for those, not for an id.
- The top of the block is at `HEAD_DECK` in the head frame on every engine, which is why they can share the head, valve
  gear and carburettor drawings.
- Outside `src/engines/` nothing may assume a cylinder count, a tooth count or which engine it is. Read `spec` or `a.L`.
- Crank turns clockwise seen from the right, so its mesh rotation is `-crank`. The gearbox input shaft turns the other way, its
  output shaft, chain and wheel the same way as the crank.
- `a.case` shakes with the engine. What hangs from the bike's frame (chain, swingarm, wheel) goes in `a.chassis`.
- Outlines seen from above (`extY`, `FLANGE`, `PAN.plate`) are (x, −z). Bolt positions are (x, z).
- Cam lobes are generated from the same lift table the physics uses. Never model them separately.
- Physics and sound are always real time. Only the picture is slowed (`Bench.slow`): it advances its own
  crank angle and looks up gas state, flow and shake in the per-cycle traces.
- `docs/noise-hunt/` is a real CB500's tick traced from a phone recording. The cam chain rattle in `synth.ts` and `chainSlaps` is set from it.
- Values with no source are marked `est` in the engine's `spec.ts`, and "(estimated)" in the UI. Keep doing that.
  `spec.est` lists the adjustable figures the Adjust and Symptoms tabs must not present as Honda's.
- Changing between stand, road and dyno from the page goes through `Rider.moveTo`, which finds neutral first. In gear on the stand the engine
  turns the wheel alone, so test for a gear as well as for `load` before judging idle or shake.
- UI bits stay in step through `keep(fn)` in `src/ui/dom.ts`, refreshed about ten times a second.

## Adding things
- An engine:
  1. Copy the `src/engines/<id>/` nearest to it. Fill in `spec.ts` from sources, mark the rest `est`, log both in `docs/SOURCES.md`.
  2. Add it to `SPECS`, then to `ENGINES`. The picker, tools and shared tests pick it up from there.
  3. Add its published power to `DYNO` in `tests/running.test.ts` and its layout to `LAYOUTS` in `tests/geometry.test.ts`
     (neither compiles without it), and its road-test top speed to `TOP` in `tests/riding.test.ts`. Set `dragArea` to match that.
  4. Tune `gas`, `carb`, `advance` and `mech` with `ENGINE=<id> bash tools/probe.sh power idle` until power and idle match.
  5. Do `layout.ts`. `npm test` catches bores, valves and crank that do not fit; everything else needs looking at in every view.
     The case has to be long enough behind the clutch for first gear, which the tests check too.
  6. Reword the parts whose text is not true of it in `index.ts`. A part id that does not exist throws at start-up.
  7. If a drawing does not suit it, pass its own builder: see `airbox` and `oilCooler` in `src/engines/cbr600f3/`, or
     `ps125i/parts.ts` for one that shares almost nothing.
- A part: `a.part({...})` in `src/scene/`. `first` = what must come off before it, `inside` = the part it comes
  away with, `vital` = the crank cannot turn without it, `works` = the mouse can work it, like the pedals. If its absence changes behaviour, add it to `WITHOUT`
  in `src/bench.ts`.
- An adjustment: field in `Tune`, effect in `engine.ts`, one entry in `ADJUSTERS`.
- A fault: one entry in `FAULTS` (`on` limits it to some engines, sizes should scale with the spec), plus a rule in `SIGNS` if nothing reveals it, plus a line in `tests/diagnose.test.ts`.
