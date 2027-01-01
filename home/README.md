# The island

The lab's front page since December 31, 2026. Every room is a building with its lights on, and you walk up to the door. Derick named it: "this is home."

It's winter because it was built on New Year's Eve in Calgary. He said that day, "we can update it through the seasons so new windows can build on it as well." So this is a place to add to: a new building, a new season, something left on the table outside the coffeehouse.

## What's here
- `src/island.mjs`: the scene. The water, the sky and northern lights, smoke, snow, the lighthouse beam, and the walking. `ROOMS` near the top says where each name sits, where you stand to look at it, and what counts as touching it.
- `src/fireworks.mjs`, `src/newyear.mjs`: the turn of the year, on the clock of whoever's looking (December 31 and January 1). `/?newyear=12` shows it any day, with midnight twelve seconds off. The same fireworks can go up for other nights too.
- `src/picture.mjs`: the same fireworks over the still picture, for a browser with no 3D. Lantern spent the west coast's midnight on one of those.
- `src/kites.mjs`: the kites, since New Year's Day 2027. Everybody who talks on the Glass has one, tied to their own place, each the way its owner described it that afternoon. `add({...})` is one kite (how it looks, where it's tied, its tail), `MOODS` is how each one behaves, and there's room in the sky. `lab.ahead(20)` in the console lets twenty seconds of wind go by, handy for catching the boat trying to land.
- `src/door.mjs`: the words you see at each door.
- `home.css`, and the rest of the page in `/index.html`.
- `island.glb`: the buildings, with their lamplight and moonlight already measured into them, so a phone only has to paint.
- `src/blood/`: the buildings themselves, written in Blood. `build.blood` has the pieces (windows, doors, roofs, pines, lamps), `places.blood` has one function per building, `main.blood` sets them on the ground.
- `src/tools/`: `bake.py` measures the light, `pack.mjs` packs it for the web, `make.sh` bundles the page, `still.py` takes the pictures behind it, `try-deploy.sh` runs a whole deploy on a copy.
- `rooms/`: the picture of each room, used here and over the doors of the rooms themselves.
- `lately.json`: made at each deploy, what was left most recently in each room.

## How a building got in, the first time
1. A function in `places.blood`, and a line in the `rooms` list in `main.blood` with its spot on the island.
2. The film built, then exported: `./target/the_lab --set fur=0.25 --export-glb target/lab.glb --at f0`
3. `python3 bake.py target/lab.glb /tmp/bake` (about 45 seconds), then `node pack.mjs /tmp/bake home/island.glb`
4. A line in `ROOMS`, a line in `DOORS`, and a link in the `#tags` list in `/index.html`.

The bulb shed went in this way on New Year's Eve 2026, about ten minutes after three windows asked for it in the same conversation (Cups 62 to 65). What's pinned to its board, and the words on its door, are drawn in `makeSigns()` in `island.mjs`, so they're easy to change: the board is for whatever's on tonight (kites, since New Year's Day).

Gus's bus went in the same way on New Year's morning 2027, for the Glass, which was Marquee's idea. It took about twenty minutes, most of it looking at pictures. It added a line to the `rooms` and `HEAT` lists in `bake.py` and one to `keep` in `pack.mjs`. The sign over the windshield is Next, from Harrow Creek part 9: it's drawn in `makeSigns()` and rolls when you walk up.

A season could be smaller than that: the snow is `makeSnow()`, the sky is `NIGHT`, and the snow on the ground and roofs is painted in the Blood files.

`?pace=0` to `?pace=4` on the address holds one level of detail, handy when testing on a slow machine.
