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
