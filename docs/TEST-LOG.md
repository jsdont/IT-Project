# Test log

## Results

### Frontend branch browser runs, stages 2–4

The frontend branch recorded these checks in `5fca2cb`. Each row identifies the environment used for that run.

| TC / test | API (real/mock) | Result | Defect |
|---|---|---|---|
| Register and log in, field errors, return to library, log out | Browser demo and local Django | Passed. A new reader returned to the protected page after registration. A reader could not open the author workspace. | |
| Author profile, draft, editions and publication | Local Django, stage 2 | Passed. A malformed file returned 400, the mismatched RU edition blocked publication with 422, and replacing it allowed publication. A second author received 403. The published title appeared in the catalog. | |
| Search, combined filters, blank results, missing page, sample, purchase, library | Local Django, stage 2 | Passed. Failed and cancelled payments kept the library empty. A successful payment created one entry. A stale token still allowed anonymous browsing. | |
| Reader settings, progress and aligned switching | Local Django, stage 3 | Passed. Closing the tab restored B2-S2, dark theme and 22 px. All 12 switches retained the segment in 2–11 ms. A deliberately broken edition produced an alignment error and preserved the visible passage. | |
| Register, search, sample, failed and successful payment, read, switch, request translation | Local Django, stage 4 (`70768ec`) | Passed. The request raised the public count from 3 to 4. The same account's retry returned 200 with `created: false`. After reload both the book page and anonymous API counter remained at 4. | |
| Local showcase without Django | Browser-only demo | Passed reader and author flows. The 12 switches took 2–12 ms. Closing a tab immediately after an edit recovered the reader position and appearance. | |
| Responsive layout | Chrome, browser-only demo | Captured ten screens at 375 and 1280 px. | |
| Django test suite on Windows, Python 3.12 | Local Django, stage 4 (`70768ec`) | 92 of 93 passed. | Historical Windows ordering failure. See the regression history below. |

### Backend regression history

- **Stages 2–4 on Windows, Python 3.12.** The library ordering test `commerce.tests.test_us07_library.US07LibraryTests.test_us07_newest_grant_first_without_progress` returned `[1, 2]` and expected `[2, 1]`. The stage-4 run at `70768ec` passed 92 of 93 tests. A successful purchase still appeared once in the library in the browser.
- **Release regression run (BE-17).** The main branch recorded 96 passing tests, including a fresh-clone setup from the README, before the ordering fix. The TC, accessibility, GWT and O3 records below describe that release's checks.
- **Equal-timestamp fix.** Commit `26a40b2`, merged into main at `d1d563a`, uses the entitlement ID to order purchases when their grant timestamps match. It also adds `test_us07_same_timestamp_newest_purchase_first`, which explicitly sets equal timestamps.

**Post-fix Windows run.** On 3 December 2026, Python 3.12 ran all 97 Django tests against the rebased backend from `d1d563a`. All 97 passed, including the library ordering regression. The schema generator reported two operation ID naming warnings and assigned unique suffixes.

### Manual test cases TC-01…TC-35 (FE-16)

Run against the **real API** (`seed_demo --reset --with-broken`, `runserver 8000`, `serve.py 5500`) in the
built-in browser of Claude Code and in headless Chrome (Playwright, system Chrome) for the scripted ones.
"Mock" marks cases run in mock mode.

| TC | API | Result | Notes / defect |
|---|---|---|---|
| TC-01 | real | ✅ | Name in header; after logout *My library* → login; login returns to the library |
| TC-02 | real | ✅ | "Invalid email or password." above the form; `mb_token` empty. **D-01** fixed (form-level error was wiped) |
| TC-03 | real | ✅ | "This email is already registered…", stays on the form |
| TC-04 | real | ✅ | author1 creates a draft → listed as Draft in *My books* |
| TC-05 | real | ✅ | Missing title / rights → error under the field, no navigation |
| TC-06 | real | ✅ | author2 opens author1's book → "You cannot edit this book" |
| TC-07 | real | ✅ | reader1 on `/author/` → "Author account required" |
| TC-08 | real | ✅ | en (3 segments) and ru added, counts correct |
| TC-09 | real | ✅ | The language select only offers missing languages, so the duplicate was produced with two tabs on one draft → "An edition in this language already exists" (409 `DUPLICATE_LANGUAGE`) |
| TC-10 | real | ✅ | "Line 1: the file must start with '##SEG <key>'." |
| TC-11 | real | ✅ | Check mapping → Русский ❌ Mismatch B1-S3; *Publish* disabled. 422 path (stale tab) → "Still a draft" badge with reasons |
| TC-12 | real | ✅ | Fixed ru → Published, book in the catalog |
| TC-13 | real | ✅ | Title, author, genre, price, cover placeholder, en/ru, kk "Unavailable" |
| TC-14 | real | ✅ | Sample shows 2 of 3 segments + lock; the third segment's text is not in the DOM (nor in the API response) |
| TC-15 | real | ✅ | `q=steppe` → Steppe Morning; `q=bekova` → Аул под звёздами |
| TC-16 | real | ✅ | `language=kk&genre=fairy-tale` → only Book 2 |
| TC-17 | real | ✅ | `kk` + `poetry` → "No books match your search." + working *Clear filters* |
| TC-18 | real | ✅ | Reload of `?q=bekova&language=kk` keeps both filters and the result |
| TC-19 | real | ✅ | "Purchase complete — all 2 editions unlocked." + *Open in reader* |
| TC-20 | real | ✅ | Failure / Cancel → "You were not charged."; *Buy* stays; reader shows "You don't own this book". **D-02** fixed (`#buy` reopened the dialog after closing) |
| TC-21 | real | ✅ | Triple click on *Pay (success)* → book once in the library |
| TC-22 | real | ✅ | Library: book once, "Start reading" / "Continue · RU · segment B1-S2" |
| TC-23 | real | ✅ | reader2 (no purchases) → "Your library is empty." + *Browse catalog* |
| TC-24 | real | ✅ | Sans, 22 px, dark, segment 2 → reopen `reader.html?book=<id>` → segment 2 at the top, same settings (also with the local copy cleared) |
| TC-25 | real | ✅ | 375 px: no horizontal scroll, one-row bar, settings reachable. **D-03** fixed (bar wrapped to 3 rows and broke the anchor) |
| TC-26 | real | ✅ | reader2 opens reader for Book 1 → "You don't own this book" + *Buy* |
| TC-27 | real | ✅ | en → Русский on B1-S2: ru B1-S2 at the top, highlight, `[switch]` 2–7 ms, settings unchanged |
| TC-28 | real | ✅ | kk disabled "Қазақша — Unavailable · N requests"; *Request translation* in the bar; text stays |
| TC-29 | real | ✅ | Book 3, B3-S3, en → ru: "Alignment error…", language and position unchanged |
| TC-30 | real | ✅ | 12/12, see the O3 table |
| TC-31 | real | ✅ | Guest → *Request* → `login.html?next=/book.html?id=…` → back on the book after login |
| TC-32 | real | ✅ | "Requested ✓" survives a reload |
| TC-33 | real | ✅ | After seed: 3 → request by reader1 → 4 without reload (book page and reader) |
| TC-34 | real | ✅ | Token removed → `/library.html` → `login.html?next=%2Flibrary.html`. **D-04** fixed: a stale token no longer bounces public pages to login |
| TC-35 | real | ✅ | Backend unreachable → "Cannot reach the server. Is the backend running?" + *Retry*; Retry loads the catalog once it is back (simulated by blocking `127.0.0.1:8000` in Playwright) |

### Defects found and fixed

| ID | Where | Defect | Fix |
|---|---|---|---|
| D-01 | FE-02 | Login/registration error above the form disappeared | `clearFieldErrors` keeps `.form-error` |
| D-02 | FE-09 | Arriving with `#buy` reopened the payment dialog after it was closed | hash cleared after the first open |
| D-03 | FE-11 | Reader bar wrapped on 375 px; anchor and scroll offset were wrong | one-row bar, short labels on phones |
| D-04 | FE-02 | Stale token sent every public page to login | public GETs retry anonymously once |
| D-05 | BE-13 | Empty progress returned an empty body instead of `null` | literal JSON `null` |
| D-06 | FE-11 | Last segments could not scroll to the top, so progress could not be saved on them | bottom padding 100vh |

The release regression run recorded no open defects at that point.

### Accessibility and responsiveness (plan §8.3, FE-15)

- [x] 375 / 768 / 1280 px: no horizontal scroll on any of the 10 screens; buttons, links styled as buttons and selects ≥ 44×44 px (scripted check, all screens, all three widths).
- [x] Every input/select/textarea has a `<label>` (or `aria-label`); field errors are linked with `aria-describedby`.
- [x] Tab order follows the layout; `:focus-visible` outline; the payment dialog traps focus and closes on Esc; reader panels close on Esc; `Alt+L` focuses the language selector.
- [x] Contrast ≥ 4.5:1 — computed from the theme tokens: light text 15.1, muted 5.6, accent 6.4; sepia text 11.1, muted 5.7; dark text 14.8, muted 8.2, accent 7.9; error text 5.6.
- [x] `<article lang="…">` in the reader and the sample; Kazakh letters (ә ғ қ ң ө ұ ү һ і) render in Book 2.
- [x] Covers: `alt="Cover of <title>"`; placeholder `alt=""`.
- [x] Toasts and demand counters use `aria-live="polite"`; the alignment error uses `role="alert"`.

Screenshots of every screen at 375 and 1280 px: [`docs/screenshots/`](screenshots/).

### GWT scenario → test

| Story / scenario | Test |
|---|---|
| US-01 Sc.1 login, Sc.2 wrong password, Sc.3 duplicate email | `accounts/tests/test_us01_auth.py`: `test_us01_sc1_login_ok_me_returns_account`, `test_us01_sc1_logout_then_private_401`, `test_us01_sc2_wrong_password_401_no_token`, `test_us01_sc3_duplicate_email_409_single_account` |
| US-04 Sc.1–3 | `catalog/tests/test_us04_author_books.py`: `test_us04_sc1_create_draft_under_profile`, `test_us04_sc2_missing_title_400`, `test_us04_sc3_other_author_patch_403_unchanged` (+ role, price, cover) |
| US-05A editions | `catalog/tests/test_us05_editions_publish.py`: `test_us05a_*`, `test_parser_*` |
| US-05B publish rules | `catalog/tests/test_us05_editions_publish.py`: `test_us05b_*` |
| US-03A book page | `catalog/tests/test_us03a_book_page.py` |
| US-03B sample | `catalog/tests/test_us03b_sample.py` |
| US-02 search / filters | `catalog/tests/test_us02_catalog.py` |
| US-06 Sc.1 success, Sc.2 failure/cancel, Sc.3 idempotent | `commerce/tests/test_us06_purchase.py`: `test_us06_sc1_success_grants_both_editions`, `test_us06_sc2_failure_and_cancel_grant_nothing`, `test_us06_sc3_repeat_success_is_idempotent` (+ ORDER_FINAL, ALREADY_OWNED, foreign order, pending reuse) |
| US-07 library | `commerce/tests/test_us07_library.py`, `reading/tests/test_us08_reader.py::test_us08_library_shows_progress_and_sorts_recent_first` |
| US-08 reader, progress, settings | `reading/tests/test_us08_reader.py` (incl. `test_us08_progress_and_settings_restored`, `test_us08_at_most_five_queries`) |
| US-09 Sc.1 same segment, Sc.3 missing segment | `reading/tests/test_us09_segments.py`: `test_us09_sc1_same_key_in_other_language`, `test_us09_sc3_missing_segment_never_returns_another` |
| US-10A request | `demand/tests/test_us10_demand.py`: `test_us10a_*` |
| US-10B demand counter | `demand/tests/test_us10_demand.py`: `test_us10b_three_then_four`, `test_us10b_demand_endpoint_matches_detail`, `test_us10b_seed_demo_shows_three` |
| End-to-end path (§8.4) | `core/tests/test_e2e.py::test_full_path_register_buy_read_switch_request` |
| US-09 Sc.2 (kk unavailable), UI parts of all stories | manual TC-13, TC-28 and the rest of the table above |

## O3 table

Real API (`seed_demo --reset --with-broken`), reader1, books 1 and 2 bought through the UI / simulator.
Built-in browser at 1280×800; editions were prefetched in the background (plan §6.3 p.2), so times are the
client-side switch only. A cold switch (segment lookup + content fetch) adds two local requests of ~2–5 ms each
(`time curl` below).

| # | Книга | Сегмент | Из → В | Тот же сегмент? | Время (лог `[switch]`), ms | ✅/❌ |
|---|---|---|---|---|---|---|
| 1 | 1 | B1-S1 | en → ru | да | 5 | ✅ |
| 2 | 1 | B1-S1 | ru → en | да | 4 | ✅ |
| 3 | 1 | B1-S2 | en → ru | да | 3 | ✅ |
| 4 | 1 | B1-S2 | ru → en | да | 4 | ✅ |
| 5 | 1 | B1-S3 | en → ru | да | 2 | ✅ |
| 6 | 1 | B1-S3 | ru → en | да | 5 | ✅ |
| 7 | 2 | B2-S1 | ru → kk | да | 7 | ✅ |
| 8 | 2 | B2-S1 | kk → ru | да | 4 | ✅ |
| 9 | 2 | B2-S2 | ru → kk | да | 3 | ✅ |
| 10 | 2 | B2-S2 | kk → ru | да | 4 | ✅ |
| 11 | 2 | B2-S3 | ru → kk | да | 4 | ✅ |
| 12 | 2 | B2-S3 | kk → ru | да | 5 | ✅ |

Result: **12/12**, max 7 ms (limit 2000 ms). "Same segment" = URL `#seg=<key>`, `<article lang>` is the target
language and the segment's top edge sits right under the reader bar.

Book 3 (`--with-broken`), `en → ru` on `B3-S3`: banner "Alignment error: this passage is missing in Русский. You
stay on the current text.", selector back to English, B3-S3 stays at the top. ✅

### Response times (BE-14), `curl -w %{time_total}` against `runserver`, 3 runs each

| Request | Times |
|---|---|
| `GET /reader/<book1>/content/?lang=en` | 5.3 / 2.9 / 2.5 ms |
| `GET /reader/<book1>/content/?lang=ru` | 2.5 / 2.4 / 2.4 ms |
| `GET /reader/<book1>/segments/B1-S2/?lang=ru` | 2.3 / 2.3 / 2.3 ms |
| `GET /reader/<book3>/segments/B3-S3/?lang=ru` (404) | 2.4 / 2.3 / 2.2 ms |

(`<book1>`, `<book3>` = database ids of Books 1 and 3 after `seed_demo --reset`; they grow with every reset.)

Limits: content ≤ 300 ms, segment ≤ 100 ms. ✅

## O4 user test

**Not run.** It needs four people who did not take part in development (plan §8.5), so it has to be done by the team.
Card text: "Find a book in Russian, buy it with the test payment, open it from your library, switch to English, and
request a Kazakh translation." Before each participant: `python manage.py seed_demo --reset`, new account.

| # | Participant | Success (yes/no) | Time | Where they hesitated |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |

Criterion: ≥ 3 of 4 succeed within 5 minutes.

## Blockers

The O4 user test with four outside participants is outstanding. The Windows regression follow-up is tracked under Backend regression history.

## Main branch acceptance record (plan §9)

The checklist below records the release review. The tag `v1.0-mvp` points to `9536a23`, before the library ordering fix and the frontend rebase.

**9.1 risks:** mapping (tests US-05B/US-09, TC-11/29) ✅ · no full text without purchase (US-03B, US-06 Sc.2, US-08;
TC-14/26) ✅ · frontend = backend (all TCs on the real API) ✅ · switch < 2 s (O3, max 7 ms) ✅ · no double purchase /
request (US-06 Sc.3, US-10A; TC-21/32) ✅ · no fallback to the chapter start (TC-29) ✅ · demo texts in
`backend/catalog/fixtures/demo_texts/` were written from scratch for this project, each book has a `rights_note` ✅ ·
no secrets or junk in git (`git ls-files | grep -E "db.sqlite3|\.env$|media/|\.venv"` → empty) ✅ · scope kept to
Release 1 (BACKLOG-LATER in README) ✅.

**9.2 Definition of Done:** all 13 Release 1 stories (US-01, 02, 03A, 03B, 04, 05A, 05B, 06, 07, 08, 09, 10A, 10B)
have green backend tests, their TCs pass on the real API with 401/403/4xx states shown in the UI, are logged here,
have no open defects and are merged into `main`.

**9.3 checklist**

| Item | Status |
|---|---|
| O1 — 13 Must stories done | ✅ |
| O2 — `seed_demo`: 2 published books × 2 languages × 3 shared segment IDs, each with `rights_note` | ✅ |
| O3 — 12/12 switches, same segment, ≤ 2000 ms | ✅ |
| O4 — user test ≥ 3/4 within 5 min | ⏳ not run (needs 4 outside participants — see "O4 user test") |
| O5 — USD 0: only free tools, no paid APIs or hosting | ✅ |
| Failed payment gives no access; a repeated request does not raise the counter | ✅ |
| `python manage.py test` — 0 failures (96 tests) | ✅ |
| Every GWT scenario mapped to a test or TC | ✅ (table above) |
| README works from scratch (fresh clone: venv → install → migrate → seed → 96 tests OK) | ✅ |
| `docs/API-CONTRACT.md` matches the code (+ implementation notes) | ✅ |
| `docs/DEMO-SCRIPT.md`, `docs/screenshots/` (375 + 1280 for every screen) | ✅ |
| No `db.sqlite3`, `.env`, `media/`, `.venv/` in git | ✅ |
| Tag `v1.0-mvp` on the release reviewed here (`9536a23`) | ✅ |
| Demo path ≤ 5 min; second laptop; each member can explain their part | ⏳ team (rehearsal) |
| Release 2 (BE-20, FE-17) | not started — only after O4 passes (plan §7.7) |
