# Agentic Programming Lab — Dodge Arena

**Lab folder:** https://github.com/Tom-Rong/Object-Oriented-Programing/tree/main/Agentic-Programming

Dodge Arena is a top-down survival game written in TypeScript and Phaser 3. Right-click to move,
press Space to blink (teleport), dodge the projectiles, and avoid the stun walls. It was built with three AI
coding agents (Developer, Evaluator and Tester) working from one development document.

- Design and agent specifications: [DEVELOPMENT_DOC.md](DEVELOPMENT_DOC.md)
- Agent definitions: [.claude/agents/](.claude/agents/)
- Agent reports for each feature: [logs/](logs/)
- Human in the loop (every architect request and decision): [HUMAN_IN_THE_LOOP.md](HUMAN_IN_THE_LOOP.md)

## How to run
```bash
cd Agentic-Programming
npm install
npm run dev      # play at the URL Vite prints
npm test         # unit tests
npm run build    # production build
```

## The agent pipeline
```
Implement (developer) -> Evaluate (evaluator) <-> Test (tester)
   ^-------------------- on FAIL ------------------------|
```
Each agent has one job (SRP) and only the tools that job needs (ISP). The Evaluator and Tester
cannot edit source code.

## Screenshots
Both skins during a stress test (dev-only P key: 100 projectiles of all six types), holding 61 fps.

**Binary skin** (the player is the `1` inside the ring cage):

![Binary skin](images/binary-skin.png)

**Classic skin** (game over screen with the Restart button):

![Classic skin](images/classic-skin.png)

## Major changes
The game changed a lot from the first design, mostly because of the architect's playtesting.
Each change went into the development doc first and then through the agent pipeline. The doc
version is shown in brackets. The architect's exact words are in [HUMAN_IN_THE_LOOP.md](HUMAN_IN_THE_LOOP.md).

1. **Bigger, faster arena (v2-v3).** The player starts in the middle of the map. The arena grew
   to 1280 × 800 (scaled down on small screens), and the player moves faster (320 px/s) because the
   first version felt slow.
2. **Stun walls became a ring cage (v4-v7, v19).** Square walls beside the player were replaced by
   a ring that spawns centered on the player, inspired by Veigar's cage in League of Legends:
   - Touching the ring freezes the player in place instead of pushing them.
   - Only one ring exists at a time, each ring stuns only once and lasts 4 s.
   - A quick 0.3 s warning flash comes before it can stun.
   - A new ring can spawn every 15 s.
3. **The dash became a teleport (v9).** The dash was replaced by a blink modeled on Flash from
   League of Legends. It jumps up to 150 px toward the cursor instantly, and only the landing spot
   counts.
4. **Score, HUD and Restart (v10-v11).** The game shows a timer and a blink cooldown bar, and a
   game-over screen with the best time. The HUD is see-through so it never hides danger. A Restart
   button was added after the first version shipped without one.
5. **Six projectile types (v12-v13, items 8-10).** The single projectile became six, each inspired by
   a League of Legends skill: Bolt, Lance, Wave, Crescent, Seeker star and Splitter. They have
   unique shapes and abilities.
   - They are all possible from the first second, with no boss-like unlocks.
   - They always fly all the way across the map.
   - They start fully outside the map.
6. **"Not a waiting game" rule (v13).** After the architect said a slow projectile felt like
   "waiting forever", a new rule says the arena is never empty for more than 2 s. Every projectile
   must enter within 1 s, and no type is slower than the base speed. The Evaluator checks this on
   every change.
7. **Binary skin (v14).** A second look made of 1s and 0s. The K key switches between Classic and
   Binary, and only the look changes, never the rules.
8. **Tuning the new projectiles from play (v16-v19).**
   - The Crescent is larger than the player.
   - The Splitter splits after a fixed 400 px instead of depending on the player's position.
   - Its two Shards fly straight at the player, so standing still is never safe.
9. **Slower difficulty ramp (v20).** The game was too hard, so difficulty now steps up every 30 s
   instead of every 10 s. Top speed comes at 5 minutes instead of 100 seconds.

## Questions

### How does MCP relate to OOP?
The Model Context Protocol (MCP) lets an AI application connect to outside tools and data in a
standard way. It maps closely onto OOP ideas:
- **Interface / abstraction.** Every MCP server exposes the same protocol (`tools`, `resources`,
  `prompts`). The client codes against that interface, not against any particular server. This is
  the same as programming to an interface instead of a concrete class.
- **Encapsulation.** A server hides how it works (a database, an API, a file system) behind its
  published tools. A client only sees the tool names, input schemas and results, like an object's
  public methods.
- **Polymorphism.** The client calls `tools/call` the same way on any server, and each server does
  its own thing. That is one interface with many implementations.
- **SRP and ISP.** Good MCP servers are small and focused (a GitHub server, a filesystem server)
  rather than one giant server. A client connects only to the servers it needs, which is like a
  class depending only on the interfaces it uses.
- **Composition.** An agent becomes more capable by combining several servers, the way an object
  gains behavior by composing other objects.

## Development doc revisions
See the version table at the top of [DEVELOPMENT_DOC.md](DEVELOPMENT_DOC.md), or run
`git log -- Agentic-Programming/DEVELOPMENT_DOC.md`.
