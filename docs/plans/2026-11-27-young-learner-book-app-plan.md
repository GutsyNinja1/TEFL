# Young Learner Book App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable web app that works as İzzet's own coursebook. The teacher view shows each child's place in the book and runs lessons. The kid view gives solo and with-parent home practice that reports back.

**Architecture:** A single Vite + Preact + TypeScript app. Units are JSON content files validated by a zod schema. A registry of activity components renders each activity in `lesson`, `solo`, `parent` or `print` mode. Progress goes through a `ProgressStore` interface: a localStorage implementation first, then Supabase (free tier) for sync. Hosted free on GitHub Pages as a PWA with offline support.

**Tech Stack:** Vite 6, Preact 10, TypeScript 5 (strict), zod 3, Vitest + @testing-library/preact + jsdom, vite-plugin-pwa, @supabase/supabase-js 2, GitHub Actions → GitHub Pages.

**Spec:** `docs/specs/2026-11-27-young-learner-book-app-design.md` (also in the claude.ai project as `claude/young-learner-book-app-design.md`).

## Global Constraints

- Running cost must stay 0 TL: free static hosting + Supabase free tier only.
- Child data: first name + progress/scores only. No photos, no voice recordings, no stored interests.
- Curriculum backbone: Cambridge Pre A1 Starters word list and grammar order. Book 2 (Movers) sketched in the outline.
- Users are 2nd–4th graders (ages ~7–10). Solo mode: instructions spoken aloud in English + icons, minimal on-screen reading, 5–10 minutes.
- Parent-mode instructions are in Turkish.
- Kids never see a login. Each tablet is linked to one child by a personal link/code. Only İzzet can open the teacher view (login).
- One book lesson = one ~60-minute session.
- New units are content files only. No code change is needed to add a unit.
- Images come from ChatGPT. Until a unit's images exist, activities use emoji placeholders, and the unit is marked `ready: false`.
- Homework is derived from the lesson's own activities (each tagged `solo` and/or `parent`). The teacher sends it with one button and can switch individual activities off.
- With-parent results: `done` + rating `happy | ok | unsure`.

## Review Focus

1. **Turkish names and text** (Hüseyin Efe, Zümra, İ/ı, ş, ğ): names render correctly, sort with `localeCompare(..., 'tr')`, and Turkish parent text displays correctly. → test in Task 9 and Task 10.
2. **Double-tap / rapid taps by a child** on an answer or "finish" button: exactly one result is recorded. → test in Task 3.
3. **Offline at home:** a result made offline is kept and syncs later without duplicates. → test in Task 9 (local queue) and Task 14 (sync).
4. **Speech not available** (some Android browsers lack `speechSynthesis`): the activity still works, the 🔊 button hides, nothing crashes. → test in Task 3.
5. **Wrong or old tablet link code:** a friendly "ask Mr. Isaac" screen appears, never a blank or crash. → test in Task 11.

## File Structure

```
content/book1/book.json                    # book outline: unit order, titles, ready flags
content/book1/units/u01-where-things-are.json
public/images/                             # ChatGPT images, by unit
src/content/schema.ts                      # zod schemas + inferred types
src/content/loader.ts                      # loadBook(), loadUnit()
src/activities/types.ts                    # ActivityProps, ActivityResult, Mode
src/activities/registry.ts                 # activity type → component
src/activities/ActivityHost.tsx            # wraps one activity: instructions, audio, once-only result
src/activities/PictureMatch.tsx
src/activities/MissingLetters.tsx
src/activities/MapPrepositions.tsx
src/activities/GrammarChoice.tsx
src/activities/ReadingQuestions.tsx
src/activities/crossword/layout.ts
src/activities/crossword/Crossword.tsx
src/activities/WritingTask.tsx
src/audio/speak.ts
src/store/types.ts                         # ProgressStore interface + records
src/store/localStore.ts
src/store/supabaseStore.ts
src/teacher/*.tsx                          # Login, StudentList, StudentBook, LessonRunner, PrintView
src/kid/*.tsx                              # KidLink, KidHome, PracticeRunner
src/app/router.ts, src/main.tsx, src/styles/*.css
tests/** mirroring src/**
.github/workflows/deploy.yml
docs/specs/, docs/plans/
```

---

### Task 1: Project scaffold, content schema and loader

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig.json`, `src/content/schema.ts`, `src/content/loader.ts`, `tests/content/schema.test.ts`, copy spec to `docs/specs/` and this plan to `docs/plans/`.

**Interfaces — Produces:**
- `type Mode = 'lesson' | 'solo' | 'parent' | 'print'`
- `ActivitySchema`: discriminated union on `type`: `'pictureMatch' | 'missingLetters' | 'mapPrepositions' | 'grammarChoice' | 'readingQuestions' | 'crossword' | 'writing'`. Every activity has `id: string`, `homework: ('solo'|'parent')[]`, `instructionEn: string` (spoken), `instructionTr?: string` (required when `homework` includes `'parent'`), `printable: boolean`.
- `LessonSchema { id, title, goals: string[], activities: Activity[] }`, `UnitSchema { id, book: 1|2, order: number, title, theme, ready: boolean, lessons: Lesson[] }`, `BookSchema { id, title, units: {id, title, order, ready}[] }`
- `loadUnit(json: unknown): Unit` (throws `ContentError` with the unit id + zod path), `loadBook(json: unknown): Book`

- [x] Step 1: Scaffold Vite Preact TS app; add vitest + jsdom; `npm test` runs.
- [x] Step 2: Write failing tests: `accepts a valid minimal unit`; `rejects parent homework without instructionTr` (error message contains the activity id); `rejects unknown activity type`; `rejects duplicate activity ids within a unit`.
- [x] Step 3: Run → FAIL (module missing).
- [x] Step 4: Implement schemas + loader (`superRefine` for the instructionTr and duplicate-id rules).
- [x] Step 5: Run `npm test` → PASS. Commit `feat: content schema and loader`.

### Task 2: Book outline and Unit 1 "Where things are"

**Files:** Create `content/book1/book.json`, `content/book1/units/u01-where-things-are.json`, `tests/content/realContent.test.ts`.

**Interfaces — Consumes:** `loadBook`, `loadUnit`.

Content requirements: The book outline lists about 12 Starters units in Starters order (e.g. hello & numbers, colours, school things, toys, my family, animals, body & face, clothes, food, my house, **where things are**, the park & sport) plus a 4-unit "Book 2 (Movers)" sketch with `ready: false`. Unit 1 written in full = `u01-where-things-are`: prepositions `in, on, under, next to, between, behind, in front of`; rooms/furniture from the Starters list (kitchen, bedroom, bathroom, living room, garden, table, chair, bed, sofa, box, door, window); question form `Where is the …? It's under the …`. 3 lessons, each with ≥5 activities mixing at least 4 types, each lesson with ≥2 `solo` and ≥1 `parent` activity, a `printable` reading or writing. Every word used must be on the Starters list (stretch words allowed only in `readingQuestions` with a glossary). `ready: false` until images exist.

- [x] Step 1: Write failing test: `every unit file in content/ loads`; `unit 1 has 3 lessons each with ≥2 solo and ≥1 parent activities`; `book.json lists every unit file`.
- [x] Step 2: Run → FAIL. Step 3: Write the content. Step 4: Run → PASS. Commit `content: book outline and unit 1`.

### Task 3: Activity framework, audio, once-only results

**Files:** `src/activities/types.ts`, `registry.ts`, `ActivityHost.tsx`, `src/audio/speak.ts`, tests.

**Interfaces — Produces:**
- `type ActivityResult = { activityId: string; correct: number; total: number; mistakes: string[]; mode: Mode; rating?: 'happy'|'ok'|'unsure'; at: string }`
- `type ActivityProps<A> = { activity: A; mode: Mode; onComplete(r: Omit<ActivityResult,'activityId'|'mode'|'at'>): void }`
- `registerActivity(type, Component)`, `getActivity(type)`
- `ActivityHost({ activity, mode, onResult(r: ActivityResult) })`: shows the instruction (English + 🔊 in solo/lesson, Turkish block in parent), and calls `onResult` **at most once**.
- `speechAvailable(): boolean`, `speak(text: string): void` (en-GB voice, rate 0.85; no-op when unavailable).

- [x] Step 1: Failing tests: `onResult fires once when complete is triggered twice quickly`; `hides speaker button when speechSynthesis is undefined`; `parent mode shows instructionTr`; `unknown type renders a friendly fallback`.
- [x] Step 2: FAIL. Step 3: Implement. Step 4: PASS. Commit.

### Task 4: PictureMatch and MissingLetters

Schemas (add to `schema.ts`): `pictureMatch { pairs: {word, image|emoji}[] }`, `missingLetters { words: {word, hide: number[], image|emoji}[] }`. Big tap targets (≥64px), tap-to-select then tap-to-match (no drag needed).

- [x] Tests: `pictureMatch reports correct/total and the mismatched words`; `missingLetters accepts letters case-insensitively and lists wrong words in mistakes`; `print mode renders blanks with no interactivity`.
- [x] FAIL → implement → PASS → commit.

### Task 5: MapPrepositions

Schema: `mapPrepositions { scene: string (image or 'grid'), objects: {id, label, emoji}, slots: {id, x, y}, tasks: {say: string, objectId, slotId}[] }`. The child hears "Put the cat under the table" and moves the object by drag **or** tap-object-then-tap-place (tap is the fallback for tablets).

- [x] Tests: `tap-tap placement into the correct slot counts as correct`; `wrong slot adds the task sentence to mistakes`; `each task is spoken via speak()`.
- [x] FAIL → implement → PASS → commit.

### Task 6: GrammarChoice and ReadingQuestions

Schemas: `grammarChoice { items: {sentence with "___", options: string[], answer}[] }`; `readingQuestions { text, glossary?: {word, tr}[], questions: {q, options?, answer}[] }`. ReadingQuestions in `print` mode renders the full text + lines for answers.

- [x] Tests: `grammarChoice scores and records the wrong sentence`; `readingQuestions shows glossary words in Turkish`; `print mode lays out text and answer lines`.
- [x] FAIL → implement → PASS → commit.

### Task 7: Crossword

`layoutCrossword(words: {word, clue}[]): { grid: (string|null)[][], placements: {word, row, col, dir:'across'|'down', number}[] }`. Algorithm: sort longest first, place the first across at the centre, then for each word try every crossing with letters already placed (both directions). Accept the first position with no conflicting letters and no side-adjacent touching. Skip words that can't be placed and return them in `unplaced`. Trim empty rows/cols. Clues are emoji/pictures in solo mode.

- [x] Tests: `places all of ['cat','table','bed','box'] with every crossing letter matching`; `no two words touch side by side except at crossings`; `returns unplaced words instead of throwing`; component `typing correct letters completes and reports`.
- [x] FAIL → implement → PASS → commit.

### Task 8: WritingTask

Schema: `writing { prompt, model?: string, lines: number }`. Lesson/print: prompt + ruled lines. Parent mode: Turkish instruction + "Bitti ✅" button + rating faces (😀 🙂 😕), reporting `{correct:1,total:1,rating}`. Never collects text in parent mode.

- [x] Tests: `parent mode reports done with the chosen rating`; `parent mode has no text input`; `print mode renders N lines`.
- [x] FAIL → implement → PASS → commit.

### Task 9: Progress store (local)

**Interfaces — Produces** (`src/store/types.ts`):
- `Student { id, firstName, grade: 2|3|4, unitId, lessonId, notes: {at, text}[], linkCode }` (`addStudent(firstName, grade)`)
- `Assignment { id, studentId, lessonId, activityIds: string[], createdAt }`
- `interface ProgressStore { listStudents(): Promise<Student[]> (sorted by firstName, tr locale); addStudent(firstName, grade): Promise<Student>; placeStudent(id, unitId, lessonId); addNote(id, text); assign(studentId, lessonId, activityIds): Promise<Assignment>; getAssignmentByCode(code): Promise<{student: Pick<Student,'firstName'|'grade'>, assignment} | null>; recordResult(assignmentId, r: ActivityResult): Promise<void>; resultsFor(studentId): Promise<ActivityResult[]>; pendingSync(): ActivityResult[] }`
- `linkCode`: 6 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no lookalikes).

- [x] Tests: `students sort Turkish-aware: [Duru, Enver Efe, Eymen, Hüseyin Efe, Kerem, Yusuf Mert, Zümra]`; `recordResult twice with same activityId+at stores once`; `results recorded offline appear in pendingSync`; `getAssignmentByCode returns null for unknown code`.
- [x] FAIL → implement `LocalProgressStore` (localStorage, try/catch) → PASS → commit.

### Task 10: Teacher view

Screens: StudentList (names → tap), StudentBook (current unit/lesson, notes, last results with mistakes highlighted, "place at unit", "send this lesson's practice" with per-activity toggles), LessonRunner (step through the lesson's activities in `lesson` mode, big screen layout), add note. Login gate component reads `store.isTeacher()` (local store: always true in dev).

- [x] Tests: `student list shows Hüseyin Efe and Zümra correctly and opens their book`; `send practice creates an assignment with only toggled-on activities and shows the link code`; `results panel lists mistakes from the last assignment`.
- [x] FAIL → implement → PASS → commit.

### Task 11: Kid view

Route `#/k/<code>`. KidLink saves the code on the device. KidHome greets by first name and shows assigned activities as big cards, marked 🧒 alone or 👨‍👩‍👧 with a grown-up. PracticeRunner runs them in `solo`/`parent` mode, shows a star per finished activity, and records results. For grade 3–4 children, fewer stickers and the same flow (the style variant is a CSS class from `student.grade`).

- [x] Tests: `unknown code shows "Mr. Isaac'a sor / Ask Mr. Isaac" screen`; `finishing an activity records a result and shows a star`; `parent cards show Turkish instructions`.
- [x] FAIL → implement → PASS → commit.

### Task 12: Print view

`#/print/<unitId>/<lessonId>`: renders all `printable` activities in `print` mode with A4 print CSS (`@page { size: A4; margin: 15mm }`), the child's name line, and a "Yazdır / Print" button calling `window.print()`.

- [x] Tests: `only printable activities render`; `no buttons except the print button`. FAIL → implement → PASS → commit.

### Task 13: PWA, offline, deploy

vite-plugin-pwa (autoUpdate, precache app shell + content + images, manifest name "Mr. Isaac's English Book", icons placeholder). `.github/workflows/deploy.yml` builds on push to `main` and deploys to GitHub Pages with `base` set to the repo name.

- [x] Tests: build succeeds (`npm run build` exit 0) and `dist/manifest.webmanifest` exists. Commit.
- [ ] Deploy verified by opening the Pages URL. (Needs GitHub: İzzet creates the repo, pushes `main`, and sets Pages → Source = GitHub Actions. Not done by the scheduled runs.)

### Task 14: Supabase sync + teacher login — BLOCKED until İzzet creates a free Supabase project and provides its URL + anon key

`SupabaseProgressStore implements ProgressStore`; tables `students, assignments, results` with Row Level Security: teacher (one email, magic-link login) has full access; anonymous kid access only through RPCs `get_assignment(code)` and `record_result(code, result)`. Local store stays as an offline cache; `pendingSync()` flushes on reconnect, using `(assignment_id, activity_id, at)` as the unique key.

- [ ] Tests (against a mocked client): `flush sends pending results once and clears them`; `duplicate result is ignored by the unique key`; `kid RPC cannot list students`. Then a manual check on the live project. Commit.

### Task 15: Images for Unit 1 — INTERACTIVE ONLY (needs ChatGPT in İzzet's browser)

Generate a consistent illustration set in ChatGPT (one style prompt saved in `content/book1/style.md`), save to `public/images/u01/`, replace emoji with image paths, set `ready: true`. Test: `realContent` still passes and every image path exists.

- [x] Done 2026-11-29 in a live session with İzzet: 28 cards in `public/images/u01/`, style in `content/book1/style.md`, Unit 1 `ready: true`.

---

## Execution notes for scheduled runs

Each run: read this plan, take the **first unchecked task that is not BLOCKED or INTERACTIVE ONLY**, follow superpowers:executing-plans for it, run `npm test`, tick its checkboxes in `docs/plans/…-plan.md`, commit and push. Stop after one task per run. If all remaining tasks are blocked, do nothing and report that.
