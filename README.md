# border-control-sim

A browser game about running a border checkpoint. Check each traveller's papers, luggage and car, then let them through or detain them. Playable in English and Bahasa Indonesia.

Plain HTML, CSS and JavaScript. No build step, no dependencies, no CDNs.

## Run it

With Docker:

```bash
docker compose up -d
```

Then open <http://localhost:4717>. From another device on the same network, use `http://<this-machine's-IP>:4717`.

`public/` is mounted read-only into nginx, so after editing a file just refresh the page. To stop the game, run `docker compose down`.

## How to play

1. **Compare the papers.** Click one item, then another. Green means they match, red means they don't, grey means no rule links them. Clicking an expiry date checks it against today's date (fixed in the game at 2026-12-12).
2. **Search the car.** Click a hatch. Cyan hatches are free. Amber hatches (door panel, fuel tank) cost 15 points if nothing is there.
3. **Scan the luggage** with the X-ray.
4. **Stamp** APPROVE or DENY / DETAIN.

The checklist note is for your own marks. It never ticks itself and is not evidence. A tutorial opens on the first visit and can be replayed from the top bar.

### Scoring

| Outcome | Points |
|---|---|
| Correct approval | +25 |
| Correct detention with at least one logged violation | +25 |
| Correct detention with nothing logged | 0 |
| Wrong decision | -20 and one strike |
| Destructive search that finds nothing | -15 |

Three strikes end the shift and forfeit the score. Restart Shift resets the score, strikes and upgrades.

### Upgrades

| Upgrade | Cost | Effect |
|---|---|---|
| Borescope Camera | 50 | No penalty for empty door panel or fuel tank searches |
| ID Code Scanner | 60 | Checks the ID number's city code and gender |
| Plate Reader Gate | 75 | Checks the car's plate and the plate's region |
| VIN Reader | 80 | Checks the VIN against the papers |
| Supervisor Waiver | 100, +50 each time | One more strike allowed |

### Hints

Hints are off by default: violations name the problem without the expected answer, and the number formats and hatch labels are hidden. The **Hints** button turns them on.

## Document formats

This section gives away the rules. The tutorial and rule book teach the same things in play.

| City | ID code | Plate prefix |
|---|---|---|
| Jakarta | 71 | B |
| Bandung | 73 | D |
| Tasikmalaya | 78 | Z |
| Surabaya | 79 | L |
| Semarang | 74 | H |

| Number | Format | Example |
|---|---|---|
| KTP ID | `ID-` city code, then birth date `DDMMYY` | `ID-71450783` |
| SIM | city code, birth date `YYMMDD`, `-`, serial | `71830745-123` |
| VIN | city code, car type, birth date `DDMMYYYY`, plate | `71SDN45071983B1234AB` |

- Women have 40 added to the day of birth, so the 5th becomes `45`.
- The KTP ID uses the KTP's origin city. The VIN uses the STNK's city.
- Car types: `SDN` sedan, `HTB` hatchback, `SUV`, `PKP` pickup.
- SIM class: `A` for sedan, hatchback and SUV; `B` for pickup. This is a game rule, not Indonesian law.

## What smugglers get wrong

About 65% of travellers are smugglers, each with one of these problems:

- **KTP:** expired, wrong city code, or wrong gender code
- **SIM:** expired, different name, forged number, or wrong class
- **STNK and car:** different owner name, plate from the wrong region, or a car plate that doesn't match
- **VIN:** wrong city, car type, birth date or plate
- **Contraband:** hidden in the luggage or in the car

## Saved progress

Progress and settings are saved automatically in a cookie named `bc_save` for one year. It is not synced between devices or accounts. The browser sends it to the web server with each request; the game has no server code that reads or stores it. **Delete save** in the top bar removes it.

## Project layout

| File | Contents |
|---|---|
| `public/index.html` | Interface, styles, translations, tutorial and saving |
| `public/game.js` | Game state, rules, upgrades and traveller generation |
| `public/VIN.js` | VIN generation and checks |
| `public/names.js` | Name lists and person generator |
| `docker-compose.yml` | nginx on port 4717 |

The three scripts load as ordinary `<script>` tags in this order: `names.js`, `VIN.js`, `game.js`.

The game logic is written in English and translated only on screen. When you add a violation message or item in `game.js`, add its Indonesian text to the `ID` table or `LINES` list in `index.html`.
