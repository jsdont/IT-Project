# Test log

## Results

| TC / test | API (real/mock) | Result | Defect |
|---|---|---|---|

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

_See plan §8.5._

## Blockers

_None._
