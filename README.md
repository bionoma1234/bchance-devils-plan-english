# BChance Games | Play Lab

The source for the **BChance Games** game library and its first playable collection, an unofficial English Devil's Plan fan adaptation.

## Pages

| URL path | Purpose |
| --- | --- |
| `/` | BChance Games home and game catalog |
| `/stonewake/` | Stonewake v2.1 · single-player spellcraft. [Release history](/public/stonewake/releases/index.html) catalogs build 44 as v1.44. |
| `/skyveil/` | Skyveil · 1v1 and 2v2 elemental arena. Also reachable at `/riftcourt/`. Preserves `?room=` codes when opening the dedicated game service. |
| `/pocket-pals/` | Pocket Ops · 3v3 tactical shooter with matchmaking, private rooms and local bot battles |
| `/devils-plan/` | Devil's Plan game selection and legacy beta lobby |
| `/devils-plan/heavy-13/` | Reconstructed Heavy 13 vs computer |
| `/devils-plan/memory-poker/` | Reconstructed Memory Poker solo/AI game |
| `/devils-plan/square-count/` | Reconstructed Square Count target-sum training |
| `/api/health` | Server health response |
| `/api/rooms` | Shared multiplayer rooms |
| `/api/pocket/*` | Pocket Ops matchmaking and private room WebSockets |

Cloudflare Workers serves the static pages from `public/` and handles multiplayer through the existing Worker and SQLite-backed Durable Objects.

The **internal Cloudflare Worker name** remains `bchance-devils-plan-english` so current GitHub credentials and deployment configuration do not need to change. The eventual public domain is `games.bchance.co`.

## Project structure

```
public/
  index.html                  # Games catalog
  devils-plan/index.html      # Devil's Plan English Edition
  pocket-pals/                # Pocket Ops client and shared simulation
src/index.js                  # Cloudflare Worker API + GameRoom Durable Object
src/pocket.js                 # Pocket Ops lobbies and online matches
tests/smoke-test.mjs          # Server-side test
tests/site-structure.mjs      # Checks the hub/game page paths
wrangler.jsonc                # Cloudflare configuration
.github/workflows/deploy.yml  # GitHub Actions auto-deploy
```

## Deploy

The GitHub workflow runs tests then deploys on commits to `main` using two GitHub Actions repository secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

1. Register a `workers.dev` account subdomain in Cloudflare Workers if you have not yet done so.
2. Confirm the above secrets are configured. Never commit credentials to GitHub.
3. Open the GitHub Actions tab and run **Deploy game to Cloudflare**, or push to `main`.
4. Check the Worker URL and test `/`, `/devils-plan/`, and `/api/health`. For multiplayer, create a Square Count room and join from a second browser/device.
5. After verifying, add the domain in Cloudflare: **Workers & Pages → bchance-devils-plan-english → Settings → Domains & Routes → Add → Custom Domain → games.bchance.co**. A custom domain requires an active `bchance.co` Cloudflare DNS zone. Keep your portfolio DNS records intact.

Node.js 22+ manual local development: `npm install`, `npm test`, `npx wrangler dev`.

## Add another game

Create `public/your-game-slug/index.html` and add a playable card linking to `/your-game-slug/` in `public/index.html`. If the game needs online players, extend `src/index.js` with separately namespaced API endpoints or a dedicated Worker as the library grows.

## Current status and limitations

The Devil's Plan adaptation now includes rule-based solo reconstructions of Heavy 13, Memory Poker and Square Count. Russian Roulette (fictional probability) and Cube Century remain experimental legacy prototypes clearly labeled as such. Its Cloudflare multiplayer beta includes six-character room codes, room chat, and synchronized Square Count rounds with server-checked answers. The Quoridor/Dice Devil Memory Poker rules and public Square Count descriptions inform the reconstructions, but exact UI and multiplayer parity with doke's site has **not** been verified. No registered user accounts, global leaderboard, moderation, or public production-scale protections are included. Rooms expire after 24 hours.

The home page includes clear placeholders for future releases. It does not claim these games already exist.

Independent fan-made game project; not affiliated with Netflix or the original site's creator. Confirm third-party rights before wider distribution.

Official references:
- https://developers.cloudflare.com/workers/static-assets/routing/advanced/serving-a-subdirectory/
- https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/


## Live multiplayer (beta)

All five game selections can now create a private room code with synchronized websocket state, chat, ready checks, host start/next-round controls, automatic round timers and server-side validation. Join links follow `/devils-plan/room/?code=ABCDEF` and rooms use the existing Cloudflare Durable Object.

- **Memory Poker**: synchronized 20-second memorization and 60-second choice with hidden selections, shared community cards and poker-hand ranking.
- **Heavy 13**: synchronized rock/chip commitments, server ordered placement, rainbow choice, passing and penalties.
- **Square Count**: simultaneous answer submission and server-side rectangle-count scoring.
- **Cube Century / Count the Cubes beta**: shared 3D stacked-cube counting puzzles and scoring. This is **not a verified recreation** of the original Cube Century.
- **Russian Roulette beta**: exactly six players, virtual credits, private/public investigation, rotation and seat result. Not a verified pixel- or rule-perfect copy of the original site.

The new multiplayer mode is an independent interpretation of documented gameplay, not a complete recreation of the referenced website. Live cross-browser behavior and visual parity still need manual verification.


## JakBox: six independent party games

- URL: \`/jakbox/\`; room controller: \`/jakbox/room/?code=ABCDEF\`.
- Six distinct game modes: Prompt Clash (Quiplash-inspired), Truth Trap (Fibbage-inspired), Sketch Bluff (Drawful-inspired), Split Vote (Split the Room-inspired), Shirt Showdown (Tee K.O.-inspired), Fake Out (Fakin’ It-inspired).
- Mechanics studied from the official Jackbox Games pages:
  - https://www.jackboxgames.com/games/quiplash
  - https://www.jackboxgames.com/games/fibbage-4
  - https://www.jackboxgames.com/games/the-jackbox-party-pack-1/drawful
  - https://www.jackboxgames.com/games/split-the-room
  - https://www.jackboxgames.com/games/tee-k-o-2
  - https://www.jackboxgames.com/games/the-jackbox-party-pack-3/fakin-it
- Differences from the commercial products: new prompts, simplified rounds, custom scoring, no licensed assets/audio/host characters, no audience mode or proprietary Jackbox integrations. Six-character BChance room codes, not Jackbox's original four-letter codes.
- Multiplayer backend: reuses \`GameRoom\` Cloudflare Durable Object for room create/join, per-player private state, ready checks, in-room chat, timed stage transitions, server-authoritative vote scoring, scoring and reconnection. The beta needs multi-device acceptance testing.
- Drawing: touch-enabled 2D stroke input with server-side point validation; graphics are player-generated and are not copied assets. No room at \`jackbox.tv\` can be joined with a JakBox code.
- Names and source references are included solely to document gameplay inspiration. This independent project is not affiliated with Jackbox Games, Inc.


### Fake Out (JakBox game 6)

- 3–6 players. In each of three sets, one randomly selected player becomes the hidden Faker and every other player privately receives the same original prompt. A different Faker is selected each set.
- Five documented Fakin’ It task categories: Hands of Truth (yes/no), Number Pressure (0–10), You Gotta Point (choose player), Face Value (emoji expression), Text You Up (freeform response).
- The Faker sees the category but not the prompt during submissions. Once all respond, the prompt and answers are publicly revealed for discussion, followed by secret accusation voting. The round has 2 tasks with 3 players or 3 with 4–6 players. Unanimity of all non-Fakers catches the Faker, or they escape after the final task.
- Scoring is an **original JakBox adaptation**, with no premature scoreboard reveal of the Faker. There is no original Jackbox artwork or code, and the remote mode uses digital representations of physical gestures.
- Official reference: https://www.jackboxgames.com/games/the-jackbox-party-pack-3/fakin-it ; the newer Fakin’ It XL has additional game types and up to eight players, which are not included here.

## Pocket Ops

[Play Pocket Ops](https://games.bchance.co/pocket-pals/) or run `npm run dev` and open `/pocket-pals/`. The original URL still works for existing bookmarks.

Two squads of three compete for up to 90 seconds. In **Elimination**, the first squad to 12 eliminations wins. In **Hardpoint**, hold the center without an opponent inside it for 30 seconds total. If time runs out, the higher score wins. Equal scores end in a draw.

### Start a match

- **Quick Play** pairs players on the same map and mode. The round starts when six players join or after ten seconds, with bots in any vacant seats. The first player sets the bot difficulty and any custom cover.
- **Friends** lets a host share a six-character room code and start the round. Bots fill empty seats and take over for disconnected players. If the host leaves the lobby, another connected player takes over.
- **Vs Bots** runs the match on your device. Choose one of three bot difficulty levels.

### Maps and Live Capture

Workstation, The Bench and Key Terminal work without a camera. In **Live Capture**, use a steady camera, freeze a frame, choose a photo or start with a blank mat. Drag to mark up to twelve cover rectangles. Tap a rectangle to remove it. Leave room for both spawns and a route to the objective.

Camera access requires HTTPS or localhost. The camera image stays on your device. Other players see the shared cover layout on a neutral mat. The server validates the rectangles and receives no image or video.

### Equipment

| Kit | Weapon | Skill |
| --- | --- | --- |
| Assault | Vector SMG | Combat roll |
| Breacher | Breach 12 | Heal |
| Marksman | Rail M7 | Shield |
| Demolition | Arc Launcher | Burst |

Open the gear wheel to choose **Smoke** or **Frag**, then select a landing spot or use **Auto throw**. Smoke blocks sight lines for four seconds. A frag grenade explodes after a short fuse. **Recon** reveals enemies through smoke and **Mine** plants a proximity trap at your feet. The wheel slows time in solo matches only.

Switching to a living allied bot gives you that operator’s position, weapon, health and cooldowns. Your name and score stay with you. When you go down, the game switches you to an available bot automatically.

### Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move | WASD or arrow keys |
| Aim and fire | Move the mouse and hold the left button |
| Assisted fire | Hold F |
| Kit skill | Space |
| Gear wheel | E |
| Switch to an allied bot | Tab |
| Reload | R |
| Zoom | V |

On touchscreens, move with the left stick. Hold the right stick for assisted fire or drag it to aim. Tap the ammo counter to reload or the radar to zoom. The action buttons let you switch operators, open the gear wheel and use your kit skill.

### Multiplayer and tests

Local and online matches use the same simulation in `public/pocket-pals/sim.js`. The Worker routes WebSockets under `/api/pocket/` to separate rooms in the existing `ROOMS` binding. Each room advances the game 30 times per second and sends 15 snapshots per second. Room state lasts for one match.

Run `npm test` for simulation, matchmaking and regression tests. Set `CHROME_PATH` to a local Chrome binary to include the browser checks outside CI. These use simulated touchscreens and a synthetic camera. After deployment, the live checks open private rooms on games.bchance.co to verify synchronized WebSocket movement and two mobile Chrome sessions.

### Release readiness

The post-deploy smoke test verifies both the Workers origin and `games.bchance.co` before opening test rooms. It checks the catalog, Skyveil launcher and cover, JakBox, and Pocket Ops. The catalog and Skyveil launcher carry the current commit stamp during deployment, so an older edge response cannot pass just because the page exists. Transient responses get a bounded retry window; persistent errors or stale commit stamps block the release check, and 4xx responses other than 404 fail immediately. Deployment preparation restores the original HTML in all three stamped pages, whether Wrangler succeeds or fails.

Run `node tests/release-readiness.mjs` for isolated propagation and room-link tests. Run `npm test` for the broader local regression suite; set `CHROME_PATH` to a working Chromium executable to include browser tests. Read-only live route check (does not create a room): `node --input-type=module -e "import {verifyReleasePages} from './tests/release-pages.mjs'; await verifyReleasePages(['https://games.bchance.co','https://bchance-devils-plan-english.bionoma1954.workers.dev'])"`. For Skyveil, a successful catalog check is not evidence of guest role permissions or a synchronized game; verify an ordinary room invitation from a separate guest and finish a normal match before claiming live multiplayer.
