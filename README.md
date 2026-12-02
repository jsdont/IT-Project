# Multilingual Digital Book Platform — MVP (Group 5, PjM 101)

A local web prototype: readers find a book, read a free sample, make one **test** purchase
(payment simulator, no real money) that unlocks **all** language editions, read with saved progress,
**switch language at the same segment**, and request missing translations (public demand counter).
Authors upload a book with at least two language editions that share segment IDs.

- Backend: Django + Django REST Framework + SQLite (`backend/`) — owner: Rassul
- Frontend: plain HTML/CSS/JavaScript (`frontend/`) — owner: Doni
- Plan / spec: [`docs/MASTER-PLAN.md`](docs/MASTER-PLAN.md) · API: [`docs/API-CONTRACT.md`](docs/API-CONTRACT.md)

## Setup

Requirements: **Python 3.10–3.13** (Django 5.1 does not support newer Pythons yet) and a modern browser.

```bash
cd backend
python3.13 -m venv .venv            # any python3.10–3.13
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                # DJANGO_SECRET_KEY, DEBUG, CORS_ORIGINS
python manage.py migrate
python manage.py seed_demo --reset --with-broken
```

`seed_demo` options:

| Command | Effect |
|---|---|
| `python manage.py seed_demo` | Adds the demo users and books if they are missing (safe to re-run). |
| `python manage.py seed_demo --reset` | Deletes the demo users and their books first, then recreates them (book ids change). |
| `python manage.py seed_demo --reset --with-broken` | Also adds **Broken Mapping Test** (its Russian edition misses `B3-S3`) and gives it to `reader1`, for the alignment-error scenario (US-09 Sc.3). |

## Run

Two terminals:

```bash
cd backend && source .venv/bin/activate
python manage.py runserver 8000
```

```bash
cd frontend
python3 serve.py 5500               # static server with caching disabled
```

Open <http://localhost:5500/index.html>. The frontend calls the API at `http://127.0.0.1:8000/api/v1`
(CORS allows `localhost:5500` and `127.0.0.1:5500`). `python3 -m http.server 5500` works too, but browsers may
keep old JS modules cached after an update.

- **Mock mode** (no backend needed): add `?mock=1` to any page URL; `?mock=0` turns it off. Error states can be
  forced with `?mockerr=<CODE>` (POST/PUT/PATCH/DELETE) or `?mockerrget=<CODE>` (GET), e.g.
  `book.html?id=1&mock=1&mockerr=ALREADY_OWNED`. Mock data lives in `frontend/mocks/`.
- **API docs:** Swagger UI at <http://127.0.0.1:8000/api/docs/>, schema at `/api/schema/`; response shapes and
  error codes in [`docs/API-CONTRACT.md`](docs/API-CONTRACT.md).
- **Admin:** `python manage.py createsuperuser`, then <http://127.0.0.1:8000/admin/>.
- **Tests:** `cd backend && python manage.py test` (96 tests, including the end-to-end journey in
  `core/tests/test_e2e.py`).

Payments are a **simulator**: the test-payment dialog offers *Pay (success)*, *Simulate failure* and *Cancel*.
No real money, cards or payment providers are involved.

## Demo accounts

Created by `seed_demo`; the password for all of them is `demo12345`.

| Email | Role | Notes |
|---|---|---|
| `reader1@demo.local` | reader (Aru) | Owns *Broken Mapping Test* when seeded with `--with-broken` |
| `reader2@demo.local` | reader (Dana) | Has requested a Kazakh translation of *Steppe Morning* |
| `reader3@demo.local` | reader (Timur) | Has requested a Kazakh translation of *Steppe Morning* |
| `author1@demo.local` | author (A. Nurlan) | *Steppe Morning* (en, ru) |
| `author2@demo.local` | author (S. Bekova) | *Аул под звёздами* (ru, kk) |

So after a fresh seed *Steppe Morning* shows **3** readers wanting Kazakh. A guided walk-through is in
[`docs/DEMO-SCRIPT.md`](docs/DEMO-SCRIPT.md); test results are in [`docs/TEST-LOG.md`](docs/TEST-LOG.md).

## BACKLOG-LATER

Outside the Release 1 scope (plan §2.3) or found during testing; not built:

- Release 2: author statistics (US-11 — successful test sales, openings by language). `BookOpenEvent` is already recorded.
- Library "Continue" shows the segment **key** (`segment B1-S2`); showing its number needs `order` in `/library/` progress.
- Side-by-side reading, machine translation, EPUB import, real payments, social login, password reset, email.
- Interface localisation (UI is English; content languages are en / ru / kk).
- Public hosting — the demo runs locally.
