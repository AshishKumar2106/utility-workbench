# Utility Workbench

30 independent browser apps in one catalog. No API keys, accounts, package installation, or backend.

## Run locally

From the repo root:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. You can also open any individual `apps/<group>/<tool>/index.html` directly. A local server is best for clipboard and storage support.

Tool inputs are processed in the browser. Some tools save data in browser storage; use their export or clear controls where available. Sample records are synthetic. This is not a shared, synced workspace.

## Included apps

### Creator

- [SRT Timeline Offset](apps/creator/srt-timeline-offset/index.html) — Shift a whole subtitle file earlier or later, then download a corrected SRT.
- [Video Chapter Builder](apps/creator/video-chapter-builder/index.html) — Turn marker notes into chapter timestamps you can paste into a video description.
- [Voiceover Time Estimator](apps/creator/voiceover-time-estimator/index.html) — Estimate script runtime at your narration speed, with optional allowance for pauses.
- [Image Resize & Compress](apps/creator/image-resize-compress/index.html) — Resize photos to fit a width and height, remove embedded photo metadata, and export a new copy.
- [Batch Slug & Filename Cleaner](apps/creator/batch-slug-cleaner/index.html) — Clean a list of titles into URL slugs or consistent file names, with duplicate names numbered automatically.
- [UTM Link Builder](apps/creator/utm-link-builder/index.html) — Build a campaign URL while preserving its current query parameters and section link.

### Office

- [CSV Key Reconciler](apps/office/csv-reconcile/index.html) — Compare two CSV lists by one or more columns to find missing, duplicate and blank keys.
- [CSV Column Profiler](apps/office/csv-column-profiler/index.html) — Get row counts, blanks, unique values, inferred types and example values for every column.
- [List Dedupe](apps/office/list-dedupe/index.html) — Remove repeated lines while keeping their first appearance, with optional case and whitespace cleanup.
- [Excel Two-Key Join Builder](apps/office/excel-two-key-join/index.html) — Build an XLOOKUP formula that matches two columns simultaneously without concatenation collisions.
- [Due-Date Bucket Tracker](apps/office/invoice-due-buckets/index.html) — Bucket a list of invoice due dates into overdue, due today and upcoming, using a date you choose.
- [Meeting Action Formatter](apps/office/meeting-action-items/index.html) — Turn rough owner, task and due-date lines into a copy-ready checklist, with missing details flagged.

### Study

- [Flashcard Desk](apps/study/flashcard-desk/index.html) — Build a deck, flip through it, and take your cards with you as a JSON file.
- [Focus Clock](apps/study/focus-clock/index.html) — Alternate a configurable focus block and short break. Pause and resume without losing track.
- [Grade Target](apps/study/grade-target/index.html) — Estimate the average score you need across your remaining coursework to hit a target.
- [Weekly Study Plan](apps/study/weekly-study-plan/index.html) — Give each subject a time slot, catch overlaps, and mark each session complete.
- [Notes to Checklist](apps/study/notes-checklist/index.html) — Paste rough notes, clean repeated lines, and turn them into a checklist you can export.
- [Recall Quiz](apps/study/recall-quiz/index.html) — Turn your own questions into a multiple-choice test, then review the questions you missed.

### Developer

- [JSON Tree Formatter](apps/dev/json-formatter/index.html) — Validate JSON, clean up indentation, and jump straight to any nested value.
- [JSON Diff](apps/dev/json-diff/index.html) — Compare two JSON documents by value. Ignore object key order and pinpoint changes by path.
- [CSV ↔ JSON](apps/dev/csv-json-converter/index.html) — Convert tabular files to JSON records and back, including quoted commas, multiline cells and Unicode.
- [Epoch Converter](apps/dev/epoch-converter/index.html) — Convert Unix seconds or milliseconds to dates, or turn an ISO date back into a Unix timestamp.
- [Cron Explainer](apps/dev/cron-explainer/index.html) — Validate a five-field numeric cron schedule and see what every field matches.
- [README Maker](apps/dev/readme-maker/index.html) — Make a starter GitHub README from your project details, then copy or download it as Markdown.

### Everyday

- [Split the Bill](apps/daily/bill-split/index.html) — Split a household bill equally or by weights, with exact cent totals.
- [Unit Converter](apps/daily/unit-converter/index.html) — Convert length, mass, volume and temperature offline.
- [Habit Calendar](apps/daily/habit-tracker/index.html) — Track recurring habits in a private seven-day grid.
- [Packing Checklist](apps/daily/packing-list/index.html) — Plan quantities, track packed items and export a trip list.
- [Unit Price Compare](apps/daily/unit-price/index.html) — Compare pack sizes fairly by price per kilogram, litre or piece.
- [Renewal Calendar](apps/daily/subscription-calendar/index.html) — Generate subscription renewal dates and export an offline calendar file.

## Verification

Run `python3 checks/check.py` to verify the catalog and the included Node tests. Node.js and Python 3 are required only for testing.
