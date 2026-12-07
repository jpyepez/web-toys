# web-toys

A phone-first, installable PWA hosting a small collection of tiny, finite,
code-generated interactive "toys" — tap a cute critter, something fun happens,
it ends in ~15–30s — to keep young children (around 3–4) entertained.

## Stack
Vite + React + TypeScript · TanStack Router · Motion (Framer Motion) ·
Tone.js / Web Audio. Static SPA, no backend. Installable PWA (vite-plugin-pwa).

## Commands
Package manager is **Bun** (use `bun install`, not npm/pnpm/yarn).
- `bun run dev` — Vite dev server
- `bun run build` — typecheck (`tsc -b`) + production build
- `bun run test` — Vitest (one-shot); `bun run test:watch` to watch
- `bun run typecheck` — `tsc -b` only
- `bun run test:e2e` — Playwright smoke test of the production build (Home and every Toy
  load with no console errors). Visual checks before a PR: `docs/browser-verification.md`

## Non-negotiable rules
- **No binary assets.** Critters are code-drawn SVG; sound is synthesized.
  No image/sprite/audio files.
- **Toys are finite, goal-driven, success-only.** No timer cutoff, no fail/lose
  state. Reaching the Goal triggers a celebratory Completion.
- **Toys plug into the Shell via a single `onComplete()` contract.** The Shell
  owns home/cards, transitions, Completion, replay/back — toys never reimplement it.
- **Home is a pure launcher.** No scores, stars, profiles, or progress meta-layer.

## Critter art

**Before drawing or changing any Toy's art (a Critter, scene, palette, Preview card
or any colour), invoke the `critter-art` skill.** It holds the house rules, the
critter lab and the checks. `src/toys/house-rules.test.ts` enforces the mechanical
rules for every Toy.

## Reference docs (load on demand)
IMPORTANT: before writing or changing Shell or Toy code, read `GLOSSARY.md` for the
domain vocabulary (use Toy / Goal / Completion / Card / Critter — not game / score / level)
and skim `docs/adr/` for the architectural decisions and gotchas behind the rules above
(e.g. the audio + test-harness constraints in ADR-0003). Rejected features: `docs/out-of-scope/`.

Active specs are GitHub issues labelled `ready` that have sub-issues — read the relevant one
(`gh issue view <n> --json number,title,body,labels,comments`) before implementing a feature.
Finished PRDs and slices from before the move to GitHub: `docs/archive.md`.

## Agent skills

Triage and implement run on [github-agents](https://github.com/jpyepez/github-agents), configured in
`.github/agents.yml`. Commit and PR title style: `docs/git-workflow.md`.

### Issue tracker

Issues and specs are GitHub issues, managed with `gh`. A spec is a parent issue with its
tickets as sub-issues. A merged PR with `Closes #<n>` closes a code ticket; `gh issue close`
is only for work that ships no code. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five triage roles; `ready-for-agent` is written as `ready`. See `docs/agents/triage-labels.md`.

### Domain docs

Glossary `GLOSSARY.md`, ADRs `docs/adr/`, out-of-scope `docs/out-of-scope/`, all writable.
See `docs/agents/domain.md`.

### New Toys

Speccing, grilling or planning a new Toy: read `docs/agents/new-toy-flow.md` first. A pitch
goes in, you decide and build, and the owner plays the result and gives feedback.

### Notes

Running notes and rough ideas are GitHub issues: label `notes` for running notes,
`needs-triage` for an idea to sort later. There is no `.work/` folder.

<!-- BEGIN @tanstack/oracles (template 4) -->

## Oracle tests

This repository tests its design with `@tanstack/oracles`. An oracle
captures the code's design as laws and enforces them against an independent
model. Work oracle first, production second.

**Who owns what.** The laws belong to the people who maintain this
repository: what the code promises, the authority for each promise, and its
limits. Propose a law, but do not adopt or change one without their
approval. The production code that the oracles own is yours. Whenever you
change it, do a good job, not a minimal or lazy one: the fast, small,
elegant version, as an optimizing compiler for the oracle would write it.
Anything that keeps every oracle passing is allowed, so a big refactor is
fine when it makes the code better; the oracle is the review. Keep it in
proportion to the task: improve the code the work touches, and when you see
a larger win elsewhere, offer it instead of turning the task into a long
optimization project.

**How the work goes.**

- **Probe first.** Before you propose anything, call the real code with
  small scripts and show what they print. Every law and every finding comes
  with a probe that can be rerun.
- **Propose the laws, then build only the approved ones.** Each law is a
  "For every …" sentence with where its promise is written: the docs, a
  test, or a maintainer's decision. A question nobody has decided is fine:
  state it as a limit.
- **Red first, like TDD, but the oracle goes red.** A bug becomes a law and
  a history that fail on the unchanged code. Then fix production at once,
  and show the run going green.
- **Never weaken or quarantine an oracle:** no skip, no `test.fails`, no
  loosened expectation, no switch that turns a check off.
- **Build the strongest model the laws need.** Compare every observable
  result they speak about. The model states the rule a user relies on,
  never the code's algorithm, even when the docs describe that algorithm.
  Give each law a calibration: a wrong answer the check must reject.
- **Run the oracles only through the gap check, never Vitest alone.** It
  prints each test file's result first, then each gap as it is judged, and
  ends with one `oracle-gaps: done` line. A run
  can take minutes: start it in the background with output to a log at a
  path of its own (never a fixed path under `/tmp`), and read the new lines
  every few seconds, acting on a failure first. Stop a
  run only by the process ID you recorded, never by name.
- **Green is not done.** A gap is a change to the owned code that no law
  notices. There are no equivalent mutants: never call one equivalent.
  Widen the histories or the check until the oracle sees it, and keep going
  until a bug or a design question turns up.
- **Report classes of bugs:** the rule broken, and the measured share of
  generated inputs that break it. Never call one minor.

**Skills.**

- To explore an area of the code (or the whole repository), find where an
  oracle would help, or propose a new one, read
  `node_modules/@tanstack/oracles/skills/oracles-explore/SKILL.md` in full
  and follow it.
- Before you create or change an oracle, or change production code that an
  oracle owns, read `node_modules/@tanstack/oracles/skills/oracles-design/SKILL.md`
  in full and follow it.
- Before you review oracle work, read
  `node_modules/@tanstack/oracles/skills/oracles-review/SKILL.md` in full.
- Before you act on review findings, read
  `node_modules/@tanstack/oracles/skills/oracles-evaluate-review/SKILL.md` in
  full.
- Lint each oracle file and each changed production file after you edit it.
  Fix every report. Do not disable a rule.
- Typecheck each oracle file after you edit it (Vitest strips types without
  checking them).
- Oracle files: `src/**/*.oracle.property.test.ts`. Gap check:
  `bunx oracle-gaps --package . --source <owned file> --seed 4271` (for example
  `--source src/shell/art/oklch.ts`). Lint: `bun run lint:oracles`.

<!-- END @tanstack/oracles -->
