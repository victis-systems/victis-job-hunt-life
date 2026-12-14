# Job Hunt Life

Job Hunt Life is a free Android app from Victis for people looking for a better job, especially hourly and entry-level
work, on a phone with no computer and patchy data. It has two halves, both offline:

1. **A job tracker:** every application with its company, job title, date, a short status list (Applied, Heard back,
   Interview, Offer, No), who to talk to, a follow-up date shown in the app, an interview day and a get-ready list.
   Each job has **Interview practice**: built-in questions picked on the phone from the job title and a pasted posting
   (`interviewQuestions()` and `checkAnswer()` in `help.js`, no AI), the person's own questions, and their answers,
   notes and ticks kept with the job (`practice`, `ownQs`, `posting`). The pasted posting never leaves the phone.
2. **A resume and cover letter maker** for people with no word editor: fill simple forms once, tap to add starter
   lines for common jobs, pick one of three looks, and save a real PDF or Word file. Cover letters start from three
   starters and reuse the resume's details.

The app is `index.html` (readable JavaScript, no build step), `docs.js` (turns the forms into a resume or letter, and
writes the PDF and the Word file by hand) and `help.js` (the built-in starter lines, skills, letter starters,
interview list and video links). Data is kept in `localStorage` under `jobHuntLife.v1`.

## Rules

- **Android only**, plus the same files hosted at https://job-hunt-life.victis.systems/ as a web app.
- **Offline first.** Everything works with no connection. No accounts, no cloud sync.
- **No Google at all**, no analytics, ads SDKs or trackers. The only Google exception is plain YouTube links (in More).
- **No job board searching or scraping, no "AI finds you jobs", no full document editor.** Keep the forms simple, big
  buttons and plain words, nothing hidden in menus.
- **Secrets never go in the repo.** Check staged files before every commit.
- **Built for F-Droid.** Follow `.github/fdroid/F-DROID.md` (master in the victis-systems repo). The F-Droid check runs
  on every pull request: keep it green.
- **Never name the developer's past employer** anywhere a user can see it.
- **Delete protection** (Derek, 2026-12-08: "Add it to all apps"). Delete protection: an optional PIN before anything
  is deleted, and Recently deleted keeps what you delete for 30 days, on this phone only (the website and the Victis
  Dev tab say "on this device only"). `victis-delete-guard.js` is an unchanged copy of `_kits/delete-guard/web/`, loaded
  with its own `<script src>` and listed in `sw.js` (localStorage keys `victis-delete-guard.victis-job-hunt-life.*`;
  the PIN is kept only as a PBKDF2 hash). Every delete goes through `guardDelete()` in `index.html`: the app's own
  "are you sure" (unchanged), then the PIN (`allow`), then a copy in Recently deleted (`keep`; if it can't be written,
  nothing is deleted), then the undo copy (unchanged), then the delete. It covers deleting a job, a cover letter, a
  resume part (work history, school, volunteer), a skill or certificate chip, Delete everything, restoring a backup
  over the app, and bringing back an undo copy over what's here; removing the AI key and clearing the undo copy ask
  the PIN only and keep nothing (the AI key, its balance and teach gift are never in Recently deleted). Not deletes:
  editing, status changes, toggling a starter line in "Ideas for this job", and turning off Help teach the Victis AI
  (a privacy choice that must always work). Delete everything's toast Undo also drops its Recently deleted copy.
  `restoreDeleted()` puts a job or letter back by id, a resume part at its old place, a chip back in its list, and
  everything back whole when the app is empty (this phone's AI key stays) or added back by id when it isn't. More has
  the Delete protection card after Report a bug, also inside Victis Dev; Back closes its sheets first. Recently
  deleted never goes in a backup file. Tests: `tests/delete-guard.spec.js`.

## The one network call: the writing helper (AI block)

The optional writing helper is the only part that goes online, and only when the person taps a ✨ button and has AI
blocks. It calls `https://systems-api.victis.systems/api` (the Victis brain, feature `job.write`, Anthropic API):

- **Sent:** the words the person chose to polish (summary, one job's lines, or a letter), or for a letter draft the job
  title, company, the posting if pasted, and their work history, skills, school and certificates, or for an interview
  practice answer they ask it to tighten, that answer with the job title and company (sent as a summary polish, the
  only kind of rewrite job.write has for it, so only the "about you" questions offer it).
- **Never sent:** their name, phone, email, city, or the list of jobs they applied to. The app adds the name itself.
- **Back:** the new wording only. The person picks "Use this" or "Keep mine".
- **Help teach the Victis AI** (a switch in More, off by default, kept only on the phone as localStorage
  `victis.teachBrain` = "1"): only when it's on does the request body carry `teach: true`. The server then keeps what
  was sent and the reply for up to 365 days under an anonymous hash of the AI key, and the first such request gives a
  one-time 3¢ free start (300,000 credits, never refilled). AI is paid with blocks only, unless the person turns this
  on. Turning it off calls `DELETE /api/ai/teach`; if that fails it sets `victis.teachForgetPending` and retries on
  the next AI call or app start. Never send `teach` for any other reason.
- A one-time notice shows exactly this before the first send. `.github/fdroid/ai-blocks` declares it for the F-Droid
  check, and the F-Droid listing carries the NON-FREE NETWORK section.

## Report a bug

Report a bug sends the person's words, the app version and the Android version to the Victis bug intake (`bugs.victis.systems`), only when they tap Send. A report written with no connection waits on the phone and goes when it's back online.
It is the shared kit `victis-report-bug.js` (copied unchanged from `Z:\Workshop\VictisApps\_kits\report-bug\web\`),
opened from the Report a bug button in More, and it posts only to `https://bugs.victis.systems/report`. Tests fake the
intake and never send to the real one.

Do not add any other network call.

## Libraries

- `jszip.min.js` (JSZip 3.10.2, MIT) builds the Word file. The web version serves the repo copy; the Android build
  takes the same file from npm (`android-app/package.json`). Keep both on the same version.
- The PDF is written by hand in `docs.js` with the standard PDF fonts, so no PDF library is needed.
