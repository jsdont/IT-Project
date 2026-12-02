# Demo script (≈ 7 minutes)

The end-to-end path from plan §8.4. Everything runs locally; payments are a simulator.

## Before the demo

```bash
cd backend && source .venv/bin/activate
python manage.py seed_demo --reset --with-broken
python manage.py runserver 8000
```

```bash
cd frontend && python3 serve.py 5500
```

Open <http://localhost:5500/index.html> in a fresh browser window (or log out first).
Password for all demo accounts: `demo12345`.

## 1. A new reader signs up (US-01)

1. **Sign up** → email `demo.reader@example.test`, a password of 8+ characters, display name, role *Reader*.
2. You land on the catalog; your name is in the header.

## 2. Find the book (US-02)

1. Type `steppe` in *Search*, choose *Language: Русский*.
2. Only **Steppe Morning** is left. Point out that the URL now holds the filters (reload keeps them).
3. Optional: `zzzz` → "No books match your search." → *Clear filters*.

## 3. Free sample (US-03A, US-03B)

1. Open **Steppe Morning**: genre, price, languages *English (Original)* and *Русский*; *Қазақша · Unavailable*,
   "3 readers want this".
2. *Read sample* → two segments and the lock: "The rest of the book is locked. Buy once — read in all languages."
   Switch the sample to Русский.

## 4. Test purchase (US-06)

1. *Buy* → dialog "Test payment — no real money".
2. *Simulate failure* → "Payment failed. You were not charged." → *Close*; the *Buy* button is still there.
3. *Buy* → *Pay (success)* → "Purchase complete — all 2 editions unlocked."

## 5. Library (US-07)

*Go to library* → the book appears once with *Start reading*.

## 6. Reading with saved place and settings (US-08)

1. *Start reading*. Open **Aa**: *Dark*, size up to **22**.
2. Scroll until the second segment is at the top (footer: "Segment 2 / 3").
3. Close the tab. Open the site again → *My library* → *Continue · EN · segment B1-S2* →
   same place, still dark and 22 px.

## 7. Switch language on the same segment (US-09)

1. In the language selector choose **Русский** (or press `Alt+L`).
2. The Russian text of the **same** segment is at the top and briefly highlighted; settings unchanged; no new purchase.
3. Show the browser console: `[switch] en ru B1-S2 …ms` — the O3 evidence (limit 2000 ms).

## 8. Request a translation (US-10A, US-10B)

1. In the selector *Қазақша* is disabled ("Unavailable · 3 requests").
2. Click **＋ Request translation** → *Request Қазақша translation* → "Requested ✓", the counter becomes **4**
   without a reload. The book page shows "4 readers want this".

## 9. Alignment error (US-09 scenario 3)

1. Log out, log in as `reader1@demo.local`.
2. *My library* → **Broken Mapping Test** → scroll to the last segment (B3-S3) → switch to Русский.
3. Red banner: "Alignment error: this passage is missing in Русский. You stay on the current text." — the text and
   position do not change (no jump to the start of the chapter).

## 10. Author side (US-04, US-05A, US-05B) — if time allows

1. Log in as `author1@demo.local` → *Author* → *New book*: title, genre, price, confirm rights → *Save*.
2. *Editions*: upload an English `.txt` with `##SEG A`, `##SEG B`, then a Russian one with only `##SEG A`.
3. *Check mapping* → "Русский ❌ Mismatch B"; *Publish* is disabled.
4. Delete the Russian edition, upload it with both segments → *Publish* → "Published", the book is in the catalog.

(Release 2, author statistics, is not part of this build.)
