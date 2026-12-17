# OpenLearn lecturer course builder

## Run locally

Use a supported Node LTS at least 22.12. From this folder run `npm ci` and `npm run build`. Use `npm run demo` for the loopback-only passwordless demo. Open [lecturer sign-in](http://127.0.0.1:3102/sign-in?role=lecturer), choose the lecturer demo, then select **My courses → Create course**. Demo users share synthetic data. To review demo submissions, run npm run demo in the admin repository and click Sign in at http://localhost:3200 with both fields blank.

For normal accounts run `npm run start -- --hostname 127.0.0.1 --port 3101` and open [My courses](http://127.0.0.1:3101/dashboard/lecturer?view=courses) with an approved lecturer account. See [SECURITY.md](SECURITY.md) for setup, review endpoints, deployment requirements and residual risks.

## Workflow

- Search and filter My courses. Edit, preview, duplicate and archive courses you authored. Existing administrator-assigned sample courses retain their original editing model.
- Choose a local cover and enter the details. Rich text supports emphasis, headings and lists with a preview. Save explicitly or wait for Saved before leaving. The editor detects version conflicts and keeps unsaved work on screen for manual reconciliation.
- Use Curriculum to add modules and eight kinds of lesson. Drag the handles, use move buttons or select a destination module. Undo and redo keep up to 40 changes in this editing session. Select Properties on smaller screens.
- Open Media library & import. Folder paths are treated as labels. Adjust the proposed module and lesson titles and attachment targets, then confirm. Uploading stores private library files before import. Leaving the dialog does not remove completed uploads. Two uploads can run at once. Retry restarts a transfer. Background persistence and pause/resume are unavailable.
- Set free or discounted whole-LKR pricing, assessment rules, completion, previews and release times. Students can access explicitly enabled free previews after sign-in. Student preview in the builder shows visible content without schedule or progress restrictions for inspection.
- Submit for approval. Administrators can approve or return feedback through the API. Editing a published course preserves the approved snapshot. An enrolled course keeps its net price and module sequence. Legacy drafts convert on read.

## Change inventory

| Area | Files |
| --- | --- |
| New editor components in components/builder | Curriculum.tsx, Fields.tsx, Media.tsx, QuizEditor.tsx, Steps.tsx, Viewer.tsx |
| New server and upload logic | app/api/media/route.ts, lib/uploads.ts, lib/server/delivery.ts, lib/server/origin.ts, lib/server/schema.ts |
| Updated pages and UI | app/dashboard/lecturer/page.tsx, components/CourseBuilder.tsx, components/LecturerPanel.tsx, components/Dashboard.tsx, components/CourseDetails.tsx |
| Updated data and API | app/api/[action]/route.ts, lib/builder.ts, lib/courses.ts, lib/server/builder.ts, lib/server/store.ts, lib/server/teaching.ts |
| Dependencies, tests and docs | package.json, package-lock.json, security/access.mjs, tests/lecturer.spec.ts, DESIGN.md, SECURITY.md, COURSE-BUILDER.md |

Added @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, sanitize-html and @types/sanitize-html. Compatible audit updates are locked. Node 20.19.4 was available for verification and reports an engine warning for sanitize-html 2.19.0.

## Verification scope

TypeScript, ESLint, the Next production build and eight security integration groups passed. The dependency audit reported zero known vulnerabilities. The repository has no separate unit test command. Chrome tests use disposable databases, widths of 375, 768 and 1440 pixels, and a 105-lesson curriculum with synthetic file fixtures. This checks mapping, persistence and access control. It does not benchmark 100 full-size videos, production network conditions or real media codecs.

## Release considerations

Direct lecturer publishing is disabled for authored courses. Owner and version checks, server validation, private media access and assessment answer filtering are enforced in the backend. The separate admin app connects to the course review endpoints. Uploads use local disk. Before public use add quarantined scanning, full format validation, storage isolation and edge limits. Payments remain manual. Assignments are instructional tasks, and certificate eligibility does not issue an externally verifiable credential.
