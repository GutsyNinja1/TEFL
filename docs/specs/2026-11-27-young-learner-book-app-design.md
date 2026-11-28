# Young Learner Book App — Design

Date: 2026-11-27
Owner: İzzet Kul ("Mr. Isaac"), private EFL tutor, Istanbul
Status: Draft for approval

## 1. Intent and the why

İzzet teaches private English lessons to young children (2nd–4th grade, roughly ages 7–10; see section 11). At school he had a coursebook: he walked in, followed the book, and spent his energy on teaching where kids struggled. In private lessons he has no curriculum and is "at a loss what to teach that day and what to use."

Buying a published coursebook isn't workable. A book costs around 16,000 TL, which is about seven of his lessons at 2,000–2,500 TL/hour. Not every family can afford one, and he has several students at different points.

**The app replaces the coursebook.** It gives him a consistent, structured "book" that we write ourselves. Each child has their own place in it. It also gives the kids short practice at home between lessons, and that practice feeds back to his teacher view.

Reference point: **Wext** (Turkish app with Oxford University Press content) for the polished, bite-sized, animated feel. The difference is that this app follows *his* book.

## 2. Goals

- **Consistency:** one course, one look, one structure, like a real coursebook.
- **Zero preparation stress:** open the app, tap a student's name, see their book at the right page and what comes next, plus notes from last time. Walk in and teach.
- **Home practice:** kids use the app on their tablet between lessons, in two modes:
  - **Solo:** the child alone. Tap/drag games, instructions spoken aloud and shown as icons, minimal on-screen reading, 5–10 minutes, stars/stickers as reward.
  - **With a parent:** richer tasks (reading a story together, writing, speaking answers aloud). Instructions for parents are **in Turkish**. Roughly weekly.
- **Results come back:** homework results sync to the teacher view, tagged solo or with a parent.
- **Lessons are screen-first:** in the lesson, teacher and child work on a screen together, with **printable pages** for bigger, more comprehensive topics (full readings, larger writing tasks, unit reviews).
- **Cheap to grow:** new units are written as content, not code, so adding a unit is fast and costs few tokens.
- **0 TL running cost:** free hosting and a free-tier database.

## 3. Non-goals

- Not a general-purpose app for the public or a commercial product (for now).
- Not for older students (IELTS, SAT). Young learners only.
- No in-app payments, no messaging/chat, no video lessons.
- No native App Store / Play Store apps. It installs from the browser ("Add to Home Screen").
- No fancy AI tutoring inside the app. The "AI" is us writing content ahead of time.

## 4. Anti-goals (would make it a failure even if it works)

- Units that drift in style or difficulty, so it stops feeling like one book.
- A young child opens the app alone and can't tell what to do.
- İzzet opens a child's book before a lesson and finds no next lesson ready.
- Collecting more data about children than needed.
- Ongoing costs creep in (hosting, subscriptions).

## 5. Curriculum

- Backbone: the **Cambridge Pre A1 Starters** syllabus, its vocabulary list and grammar order. (İzzet is a Cambridge Speaking Examiner and chose this.)
- Structure: **Book → Units (themes, e.g. animals, my house, food, where things are) → Lessons**. Each lesson mixes several activity types, like a coursebook spread.
- Personal touches layered on top, e.g. a child's football team or interests in examples, without writing a separate book per child.
- A child can **start at any unit**. Current students are already partway through English and shouldn't restart from "hello."
- We write units **ahead of the fastest student** so the book never runs out.

## 6. Activity types (first set)

Taken from what İzzet named as typical TEFL kids' book content:

- Reading with comprehension questions
- Grammar fun (short, game-like grammar practice)
- Spelling / **missing letters**
- Writing tasks
- **Crossword puzzles**
- **Maps for prepositions** (drag objects in/on/under/next to/between; directions)
- Picture–word matching (implied by solo mode)

Each type has an on-screen version and, where it makes sense, a printable version.

## 7. The three faces of the app

1. **Teacher view (İzzet):** list of students → tap a name → their book, current position, next lesson, last-session notes, and homework results (solo / with parent, what they got wrong). He runs lessons from here on a screen with the child and can print pages. He can move a child's bookmark, add notes, and assign homework.
2. **Kid view (tablet at home):** big, colorful, mostly icons and audio. Shows only that child's assigned practice. Solo and with-parent activities are clearly marked.
3. **Content (behind the scenes):** units and lessons written as data files that the engine turns into screens and print pages. We (İzzet + Claude) write these. Images come from ChatGPT.

## 8. Approaches considered

- **A. One book engine + content files + free online sync (CHOSEN).** Build the app and activity types once. Units are content files. Progress syncs through a free-tier online database. Chosen because it's the only option giving consistency and cheap new units, while keeping kids' homework visible to the teacher at 0 TL.
- **B. Same engine, no online database.** Progress stays on each tablet, and parents WhatsApp a code/QR. Rejected: clunky, and homework is only visible if parents remember.
- **C. Hand-built mini-app per unit** (like his earlier HTML5 classroom tools). Rejected: style drifts, each unit costs much more, progress tracking is hard to add. Works against both consistency and cost.

## 9. Decisions made (how it gets built)

- **Web app installable on tablets** (Progressive Web App): open a link once, "Add to Home Screen", runs full-screen and **offline** once loaded. Works on iPad and Android.
- **Free static hosting** (e.g. GitHub Pages or Cloudflare Pages).
- **Free-tier online database** for progress sync (Supabase suggested).
- **Minimal child data:** first name + progress/scores only.
- **Images:** generated in ChatGPT (İzzet's preference), then added to content.
- **Tools:** Claude for coding and content, ChatGPT for images and UI visuals, Grok available for extra help.
- **Parent instructions in Turkish.** Kid-facing instructions spoken aloud in English with icons.
- Work through the installed plugins, Superpowers for planning and building.

## 10. Calls made by Claude (İzzet can override)

- "One book, many bookmarks": a single shared course, not a separate book per child.
- Children can be placed at any unit.
- Homework results tagged solo vs with parent.
- Turkish parent instructions.
- Store only first names and scores.
- **One book lesson = one ~60-minute session.**
- **Book 1 covers Starters.** The outline also sketches "Book 2" (Movers) early, because Duru may need it soon (see section 11).
- **With-parent results come back as "done" plus a simple rating** (e.g. 😀 / 🙂 / 😕 for how it went). No photos or voice recordings of children, which keeps the data minimal and within the free tier.
- **Homework is built automatically from the lesson's own content** (same words and sentences, in game form). İzzet presses one button, "send this lesson's practice", and can switch individual activities off. Each lesson's content file tags which activities are solo and which are with-parent, so there's no separate homework writing.
- **Personalisation is done by hand in version 1.** İzzet adapts examples live in the lesson. Content stays neutral, and no interests are stored. Stored interests with swappable examples can be added later if wanted.

## 11. Students at launch (İzzet's answers)

Seven students, wider than the original 6–8 range (2nd to 4th grade, roughly ages 7–10):

- **2nd grade:** Yusuf Mert, Enver Efe, Hüseyin Efe, Zümra, Eymen
- **3rd grade:** Kerem
- **4th grade:** Duru

Hüseyin Efe and Eymen are currently on places, maps and directions.

Calls that follow from this:
- **The first unit we write is "where things are": prepositions, places and directions**, because two students need it now. İzzet places every other child at a starting unit in the teacher view.
- **The design must suit ages 7–10**, not just 6–8. Older kids (Kerem, Duru) get the same engine but should not feel babyish: less sticker-heavy, more reading.
- **Duru (4th grade) may outgrow Starters soonest.** "Book 2" (Movers) is planned for in the outline rather than left as a far-off "later".

## 12. Access and devices (İzzet's answer: "accessible anywhere")

- **Teacher view works on any device, anywhere:** his laptop, phone, or a child's tablet. It's online with offline support, and **protected by a login that only İzzet has**. Kids never see a login screen.
- **Each child's tablet is linked to that child** once (a personal link or a short code), with no password for kids.
- If İzzet opens the teacher view on a family tablet, he logs out at the end. Logging out is a single, clearly visible action.
- **Printable pages** open as print-ready pages / PDF from the teacher view at any time. They can be downloaded ahead of time when no printer is nearby.

## 13. Content workflow (İzzet's answer: "we fix it together")

- **No in-app editing screen** in version 1. Content lives in files that Claude writes and edits. İzzet reviews units and asks for fixes in chat.
- **Claude commissions ChatGPT for the images itself**, by driving ChatGPT in the browser, and brings the images into the content. A unit is "ready" only when its images are in.
- Changes go live when Claude publishes them.

## 14. Left to the builder

- Exact framework/libraries, file format for content, database schema.
- How audio is produced (recorded vs text-to-speech) — builder recommends, with quality for young learners as the priority.
- Visual style details (to be shaped with ChatGPT-generated UI concepts).
- The exact mechanism for linking a tablet to a child, and for İzzet's login.
- Order of building: suggest a first working slice (teacher view + kid view + 2–3 activity types + the "where things are" unit) before expanding.
