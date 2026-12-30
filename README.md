# Engines on the bench

Honda engines, with gearbox and back wheel, that you can start, strip and get wrong, in 3D, with sound: the 1995 CB500 twin, the 1995 CBR600F3 four, the 2004
CBF600N built on it, the 1997 VTR1000F Firestorm V-twin, the 2002 VFR800 VTEC V4 and the 2007 PS125i scooter.

**To use it:** open https://cubriacarlos.github.io/Engine_sim/ in Chrome or Edge. Without internet, build it and open `dist/index.html`, a single file.

**To change engine:** use the buttons at the top left. Adding `?engine=vfr800` to the page's address opens that one
directly (`cb500`, `cbr600f3`, `cbf600n`, `vtr1000f`, `vfr800`, `ps125i`). Changing engine puts everything back together.

**To share it:** send that link, or the one file. Nothing else in this folder is needed to use it.

**To work on it:** `npm install`, then `npm run dev`. `npm run build` rebuilds `dist/index.html`, `npm test` runs the tests.

| Key | Does |
|---|---|
| S | Starter, hold it |
| W or ↑ | Open the throttle while held |
| E, Q | Gear up, gear down, on the stand or on the road (the scooter has none) |
| N | Neutral |
| ↓ | Brakes while held |
| C | Pull the clutch while held (the scooter has none) |
| K | Kill switch |
| ← → | Turn the crank by hand when stopped |

**To ride:** start it, choose "On the road", press Q for first and hold W. The clutch looks after itself on every change. Before you stop,
press N or hold C, or it stalls like a real one. The Gearbox view shows the forks and gears move as you change.

**The pedals work too.** Drag the gear pedal up or down with the mouse to change gear, and hold the brake pedal down to brake. The gear pedal
is on the left (see the Final drive view), the brake pedal on the right. On the stand the back wheel spins in the air. The scooter has no
pedals: hold the arm on its rear brake instead.

Click a part to read about it, double-click to take it off. Drag to turn the view, scroll to zoom.

`docs/STATUS.md` says what is accurate, what is estimated and what comes next. `CLAUDE.md` has the steps for adding an engine.

The CBR600F3's valve clearances, idle speed and several other settings are estimates, and so are smaller things on every engine.
The page marks them. Do not set up a real one from them.
