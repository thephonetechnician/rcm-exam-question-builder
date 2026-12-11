# RCM Examinations & Records handover

## Checkpoint · 9 December 2026

Start in `rcm-exam-question-builder/`. It has its own Git history. The enclosing `RCM_ACCADEMIC_PORTAL/` directory is a separate Git repository with no commits and contains private working artifacts under `outputs/`.

- Branch `rcm-academic-portal`, baseline commit `802db9b50224cd675c2e16d41399e3fd46b8f6db`. The local remote-tracking ref matched HEAD when checked. The working tree was clean before this handover was added.
- The latest commit adds the school portal upload-status filter to submission history and introduces a Student Exam entry page.
- `node tests/run-all.mjs` passed. `node --test tests/*.test.mjs` also passed all 23 test files using Node v26.13.0. These are local checks. Hosted behavior and deployment versions were not verified during handover.

## What the portal does

This is a static HTML/CSS/JavaScript portal with Google Apps Script and Sheets backends. The frontend is set up for GitHub Pages. The repository has no package install or build step for its local test commands.

| Entry point | What to inspect |
| --- | --- |
| `index.html` | Portal home, lecturer access and links to other workflows. See `js/portal.js` and `js/portal-config.js`. |
| `score-submission.html` | Course roster, score entry, drafts and submission. See `js/score-submission.js` and `js/score-api.js`. |
| `submission-tracking.html` | Public class-based submission tracking. See `js/public-tracking.js` and `docs/PUBLIC_SUBMISSION_TRACKING.md`. |
| `score-admin.html` | Submission history, class and lecturer administration, branding and exports. Start with `js/score-admin.js` and `js/admin-workspace.js`. |
| `exam-builder.html` | Question paper authoring, saved papers and Word export. Start with `js/ui.js`, `js/document-generator.js` and `js/google-drive.js`. |
| `student-exam.html` | External exam entry point. The title, schedule and responder URL in `js/student-exam.js` are empty, so students see the access placeholder. |

Score and portal server modules are under `apps-script/portal/`. Start with its README for installation and deployment context. Upload statuses and their reasons are recorded through `09_ScoreService.gs`. The Question Builder uses its own Apps Script integration. See `README.md` for feature guides. Its older staging notes predate the endpoints now configured in `js/portal-config.js` and `js/score-config.js`.

## Run and check locally

From the inner repository root:

```powershell
git status --short --branch
node tests/run-all.mjs
node --test tests/*.test.mjs
```

Run each preview in a separate terminal when needed:

- `node tests/preview-scores.mjs` serves a synthetic score workflow at `http://127.0.0.1:4174/score-submission.html`.
- `node tests/preview-exam.mjs` serves a synthetic Question Builder at `http://127.0.0.1:4175/exam-builder.html`.

The regular portal pages contain configured service URLs. Use the synthetic previews or mock service responses in browser tests to keep test traffic local. Deployment access, server-side settings and live records stay with the project owner.

## Suggested first task

Add a local browser regression check for the school portal upload-status filter in submission history. Start with `score-admin.html`, `js/score-admin.js` and `tests/preview-scores.mjs`. The existing suite checks backend upload-status behavior. Use synthetic admin history records and mock responses for the browser check.

Verify that each filter shows the expected records, that All includes older records with no status, that a partial upload requires a reason, and that a saved status change updates the results under the active filter. Report the test command and outcome. Fix any confirmed issue within this workflow and rerun the local suite.

The Student Exam page can be activated separately when the exam coordinator supplies the published student responder URL, title and schedule. Keep the questions, answer keys and exam administration inside the exam platform.

## Transfer the project

Give the next model the inner repository and this file. For a Git-based transfer, include this handover separately until it is added to Git. For a file-based transfer, use the reviewed project source and this file. Leave the parent `outputs/` folder out of the transfer. It includes private staging inputs and spreadsheets. Keep live student records, filled rosters, grades, PINs, tokens and database exports out of the handover.

Paste this into the receiving chat:

> Read HANDOVER.md in rcm-exam-question-builder. Verify the branch, local changes and test baseline. Flag any mismatch with the handover, then carry out the suggested first task using synthetic data. Report what changed and how you verified it. Keep the work local.
