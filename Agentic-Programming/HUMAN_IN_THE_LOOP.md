# Human in the Loop: Architect Decisions for Dodge Arena

This file records every request and decision the human architect made while Dodge Arena was being built.

Dodge Arena was built by three AI agents, each with one job:
- the **Developer** writes the code;
- the **Evaluator** reviews it against the design;
- the **Tester** builds the game and checks it.

The agents never decide what the game should be. The human architect does: they set the design, play the game, and judge how it feels. Every change goes through the same loop:

1. The architect asks for something, or answers a question.
2. Claude records the request in [DEVELOPMENT_DOC.md](DEVELOPMENT_DOC.md), the single source of truth, and adds a new version.
3. The Developer builds it. The Evaluator reviews it, and the Tester tests it if the review passes.
4. The architect decides whether to send the work on, and whether to commit and push it.
5. The architect plays the game and gives feedback, which starts the loop again.

When a detail was missing, Claude picked a default and marked it in the doc as "pending architect confirmation". It was marked "confirmed" only after the architect said so.

Quotes are the architect's own words, unedited. Doc versions refer to the revision table at the top of [DEVELOPMENT_DOC.md](DEVELOPMENT_DOC.md). The agents' reports for each step are in [logs/](logs/).

Requests marked ▶ came from the architect playing or reviewing the game and asking for a change. The design went through 20 versions (v1 to v20).

## 1. Design and movement (v1 to v3)

| Architect's words | What changed | Doc |
|---|---|---|
| "start player in the middle of the map" | The player starts at the arena center | v2 |
| "I want them to be a circle around the player with enough space for them to move in. they will spawn like any other projectile" | The fixed walls became stun walls that spawn on a timer around the player | v2 |
| ▶ "the clicking feels really slow and make the map larger" | Player speed went up to 320 px/s, and the arena got bigger | v3 |
| "cap it at 1280x800" | The arena is never larger than 1280 × 800 | v3 |

## 2. Stun walls, later the ring cage (v4, v5, v7)

| Architect's words | What changed | Doc |
|---|---|---|
| ▶ "spawn one wall at a time check before spawning another." | Only one wall can exist at a time | v4 |
| "extend the cooldown for that one to 10 secs for now. We will add different projectiles later that will help randomize" | Walls are checked every 10 s instead of every 3 s | v4 |
| ▶ "dont push the player instead freeze them in place" | A stun freezes the player instead of pushing them | v4 |
| ▶ "only stun once per wall. drop the up time on the wall to 4s" | Each wall stuns only once, and lasts 4 s | v5 |
| "make the stun wll a circle that surrounds the player. look at veigar cage for reference" | The wall became a ring cage centered on the player | v7 |
| ▶ "it should flash a warning very quickly, the size should be a bit larger" | A 0.3 s flashing warning was added, and the radius went from 120 to 150 | v7 |
| "the fps, cage, and defailts are fine" | The ring and Claude's defaults were confirmed | v7, v8 |

## 3. Projectiles and difficulty (v6, v8)

| Architect's words | What changed | Doc |
|---|---|---|
| "for spawning allow them to spawn from anywhere along the sides" | Projectiles can spawn from any point on the border | v6 |
| "if the tester works commit and start on the next part. If you have any questions move to next thing until I get back." | Claude picked defaults while the architect was away. The architect confirmed them later | v6 |
| "restart is fine, explain fps issue more" / "option 1" | The architect chose how to handle the frame rate test | v8 |

## 4. Blink (v9)

| Architect's words | What changed | Doc |
|---|---|---|
| "lets make it a teleport rather than a dash. Reference flash from league of legneds" | The dash became a teleport (blink). `DashAbility` was renamed `BlinkAbility` | v9 |
| "fix the bug then send to evaluator, keep 150. why does it teleport you toward the top left?" | The architect found a bug while playing. The range stayed at 150 px | v9 |
| "make it do nothing" | A right-click that starts outside the game window is now ignored | v9 |

## 5. Score, HUD and game over (v10, v11)

| Architect's words | What changed | Doc |
|---|---|---|
| "continue with the time at the bottom, the cooldown, game over. dont do the restart for now" | The timer, the cooldown bar and the game-over screen were built. Restart was left out on purpose | v10 |
| "1. yes, 2. yes make it see-through first" | The HUD is 50% see-through | v10 |
| "include a restart button" | A Restart button was added to the game-over screen | v11 |
| "the restart button works" | The architect checked it by playing | v11 |

## 6. Projectile types (v12, v13)

| Architect's words | What changed | Doc |
|---|---|---|
| "I want them to fly all the way across, the projectiles are fine, change them so that instead of being like a boss they are just a possible projectile that could be launched" | Six projectile types, inspired by League of Legends skills. All of them can appear from the start, with no boss-like unlocks | v12 |
| ▶ "fix the edge problem, make the wave faster. It feels like I am waiting forver. Add to the evaluator that it should not feel like a waiting game" | Projectiles start fully outside the map, and the Wave is faster. A new rule (V19) says the game must never feel like a waiting game, and the Evaluator checks it every time | v13 |

## 7. Skins (v14)

| Architect's words | What changed | Doc |
|---|---|---|
| "can u make a different skin for the game using a 1 and 0 design" | A new Binary skin made of 0s and 1s | v14 |
| "make it so you are able to switch between the two" | The K key switches between the Classic and Binary skins | v14 |
| ▶ "I just played it the skin is cool" | The Binary skin was kept | v16 |

## 8. Crescent and Seeker star (v15, v16)

| Architect's words | What changed | Doc |
|---|---|---|
| "start the crescent and seeker star" | Both types were built | v15 |
| ▶ "the cresent needs to be a bit larger than the normal circle" | The Crescent's radius went from 14 to 18, larger than the player, and it is drawn thicker | v16 |

## 9. Splitter and Shard (v17 to v19)

| Architect's words | What changed | Doc |
|---|---|---|
| "start the splitter and shard, I think its ok for now" | Item 10 was started. Equal chances for all six types were accepted for now | v17 |
| "the choices are fine" | Claude's defaults for the split were confirmed | v17 |
| ▶ "intead of a distance away from you make it so that it has a set distance before it splits" | The Splitter splits after flying 400 px, no matter where the player is. Before, it almost never split near the walls | v18 |
| ▶ "make try split to try to hit the player instead" | The Shards now aim at the player | v19 |
| ▶ "no have the 2 split to try and hit you." | The architect rejected the first version, where the Shards passed on either side of a player who stood still. Now both Shards fly straight at the player | v19 |

## 10. Balance (v19, v20)

| Architect's words | What changed | Doc |
|---|---|---|
| ▶ "change the rings cooldown to 15" | A ring can spawn every 15 s instead of every 10 s | v19 |
| ▶ "The difficulty is a bit tough right now make it so that it increases every 30 seconds" | The difficulty goes up every 30 s instead of every 10 s | v20 |
| "yes mark them as confirmed in the doc" | The 400 px split distance and the 12 px Shard offset were confirmed | v20 |

## How the architect controlled the agents

The agents only moved forward when the architect told them to. Typical instructions:

- **Sending work on:** "send to eval", "if evaluator approves send to tester", "send to evaluator when done, then tester if it passes"
- **Publishing:** "commit to github", "if tester passes commit and push to github", "yes commit and push if both pass"
- **Stopping and limits:** "stop for now", "run the test but stop at 97% usage", "dont have time to do that right now"
- **Checking on progress:** "where are we at?", "how many features do we have left?", "what did you add?", "did we skip the dev dock part"
- **Questioning the agents:** "so what happened to the old walls", "how would u fix the bug", "did you delete things from the one drive?"

Nothing was committed or pushed without the architect's approval for that change.
