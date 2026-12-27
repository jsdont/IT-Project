# Multilingual Digital Book Platform

Group 5 · IT Project Management (PjM 101)

Readers can find a book, read a free sample and make one simulated purchase to unlock every available edition. The reader saves the current passage and keeps it in view when switching languages. Readers can also request a missing translation and see the demand count. Authors upload their own books, compare segment IDs across editions and publish the matched texts.

Rassul owns the Django REST Framework and SQLite backend. Doni owns the HTML, CSS and JavaScript frontend. The [master plan](docs/MASTER-PLAN.md) and [API contract](docs/API-CONTRACT.md) describe Release 1.

## Local catalog and reader update

The default catalog has 24 bilingual titles. The two original demo books still support the defense walkthrough. The [22 additional works](docs/CLASSICS.md) include illustrated covers, text sources, samples and matching passages in two languages per book.

- Search by title or author, then filter by language or genre. The home page shows up to three books in progress.
- Use the heart on a book to save it to your personal wishlist. Buying a book keeps it on the list. A reader can open purchased books there, and authors can open their own work.
- Open **My library** to filter by reading status. The percentage uses the saved passage number in the current edition. The final passage counts as completed.
- Open the profile from the header to edit your display name, avatar color, preferred reading language, reading settings and password. The saved position and language take precedence when resuming a book.

## Run the full application on Windows

Double-click `start-project.cmd` with Python 3.10–3.13 installed. It starts or reuses Django on port 8000 and the frontend on port 5500, then opens the live application. The first run on a fresh checkout installs the backend dependencies and seeds a new SQLite database. Later runs preserve your users, books and purchases. To start or check both servers without opening a browser, run `.\start-project.cmd -NoBrowser` from PowerShell.

## Start the frontend

From the repository root, choose one of these launchers. Use a modern browser.

| Environment | Command |
|---|---|
| Windows with Node.js 18+ | Double-click `start-frontend.cmd` to start the server and open the browser demo. |
| Windows, macOS or Linux with Node.js 18+ | Run `node scripts/serve-frontend.mjs`. |
| Python | Run `python frontend/serve.py 5500` (or `python3 frontend/serve.py 5500`). This server disables caching during development. |

| Mode | Open | Where the data lives |
|---|---|---|
| Full application | [Django application](http://127.0.0.1:5500/?demo=0) | Django and SQLite. Start the API using the steps below. |
| Standalone browser demo | [Local demo](http://127.0.0.1:5500/?demo=1) | IndexedDB in the current browser profile. Accounts, purchases, uploads and reading progress persist between visits. The browser demo adds missing classics to the two example books and keeps existing user data. Use made-up credentials when registering. |
| Static API examples | [Contract fixtures](http://127.0.0.1:5500/?mock=1) | Fixed JSON responses in `frontend/mocks/`. Use `mockerr=<CODE>` for write requests or `mockerrget=<CODE>` for reads to preview error states. |

The selected mode persists as you navigate. Switching modes clears the active login. The payment dialog simulates success, failure and cancellation. All amounts are test values.

## Start the Django API

Keep the frontend server running. Open a second terminal in the repository root. Use Python 3.10–3.13. The commands below use 3.12 and assume a fresh checkout.

**Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py seed_classics
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

**macOS or Linux**

```sh
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py seed_classics
python manage.py runserver 127.0.0.1:8000
```

Open the [full application](http://127.0.0.1:5500/?demo=0). The frontend calls `http://127.0.0.1:8000/api/v1`. For different ports or hosts, update `API_BASE` in `frontend/js/config.js` and `CORS_ORIGINS` in `backend/.env`. The default settings allow both `localhost:5500` and `127.0.0.1:5500`.

## Demo accounts and books

Both the standalone demo and the seeded Django database have the following accounts. Their initial password is `demo12345`. In the standalone demo, the **Demo accounts** menu on the login page fills in the first reader or first author.

| Email | Role | Seeded activity |
|---|---|---|
| `reader1@demo.local` | Reader · Aru | Ready for a first purchase and a first translation request |
| `reader2@demo.local` | Reader · Dana | Requested Kazakh for *Steppe Morning* |
| `reader3@demo.local` | Reader · Timur | Requested Kazakh for *Steppe Morning* |
| `author1@demo.local` | Author · A. Nurlan | Published *Steppe Morning* in English and Russian |
| `author2@demo.local` | Author · S. Bekova | Published *Аул под звёздами* in Russian and Kazakh and requested Kazakh for *Steppe Morning* |

Each example book has three matching passages per edition. On a fresh seed, the Kazakh request count for *Steppe Morning* starts at three. Use the [demo walkthrough](docs/DEMO-SCRIPT.md) for the reader and author journeys. The book editor also offers matching English and Russian sample files for a new upload.

### Django seed options

Run these from `backend/` with the virtual environment active. On Windows you can use `.\.venv\Scripts\python.exe` in place of `python`.

| Command | Effect |
|---|---|
| `python manage.py seed_demo` | Creates missing demo accounts and books. Keeps existing books and account activity. |
| `python manage.py seed_classics` | Adds the missing classics. The Windows launcher runs this when starting Django. |
| `python manage.py seed_demo --with-broken` | Also creates *Broken Mapping Test* and grants it to `reader1`. Its Russian edition lacks `B3-S3`, allowing you to test the alignment error. |
| `python manage.py seed_demo --reset` | Deletes the `@demo.local` accounts and associated data, then rebuilds the fixtures. Book IDs can change. Use on a disposable demo database. Add `--with-broken` to include the alignment test. |

## Tests and API tools

- From `backend/` with the virtual environment active, run `python manage.py test`. The suite includes the end-to-end journey in `core/tests/test_e2e.py`. The [test log](docs/TEST-LOG.md) records results by revision and identifies checks that still need participants.
- Browse the [Swagger UI](http://127.0.0.1:8000/api/docs/) or download the [OpenAPI schema](http://127.0.0.1:8000/api/schema/).
- To use the [Django administration site](http://127.0.0.1:8000/admin/), first run `python manage.py createsuperuser`.

## BACKLOG-LATER

- Release 2 proposes author statistics for successful test sales and openings by language. The backend already records book-open events.
- Other ideas outside Release 1 include side-by-side reading, machine translation, EPUB import, real payments, social login, password recovery, email, interface localisation and public hosting. The current interface is in English and the supported content languages are English, Russian and Kazakh.
