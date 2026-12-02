# MASTER PLAN — Multilingual Digital Book Platform (MVP, Release 1)

> **Назначение документа:** полный набор инструкций, чтобы **за один проход** построить MVP от пустой папки до принятого продукта. Выполняй разделы и шаги **строго сверху вниз**. Шаг не считается выполненным, пока не пройдена его проверка «Готово, когда».
>
> **Источники требований:** `TSIS (done by me)/Group 5/TSIS 1/TSIS1-2.pdf`, `TSIS 5/TSIS 5.pdf`, `TSIS 6/TSIS6-7-v2.pdf` (основной), `TSIS 4/TSIS4-Revised.pdf`.
>
> **Исполнители:**
> - **Rassul — backend.** Отвечает за все задачи `BE-xx` и ревьюит PR Doni.
> - **Doni (Danial) — frontend/UX.** Отвечает за все задачи `FE-xx` и ревьюит PR Rassul.
>
> Zhamshid Kabanbay (PM/PO) и Beibarys (QA) **вне рамок этого плана**, задач у них нет.
>
> Если план выполняет один исполнитель (человек или AI-агент), он делает задачи обеих ролей в указанном порядке. Метки BE/FE сохраняются: они нужны, чтобы на защите каждый объяснял свою часть.

---

## Оглавление

1. Правила выполнения
2. Цель и рамки
3. Архитектура и окружение
4. Модель данных
5. API-контракт v1.0
6. Frontend-спецификация
7. Порядок выполнения (шаги)
8. Тестирование
9. Финальная приёмка

---

## 1. Правила выполнения

1. **Порядок обязателен.** Выполняй шаги раздела 7 последовательно. Внутри одного шага задачи BE и FE независимы: их можно делать параллельно. FE-задачу всегда начинай на моках и переключай на реальный API, когда смержена BE-задача из её колонки «Интеграция с».
2. **Контракт — закон.** Код backend и моки frontend обязаны точно соответствовать разделу 5. Если контракт нужно изменить:
   1. обнови `docs/API-CONTRACT.md` (повысь версию: v1.1, v1.2, …);
   2. в **том же** коммите обнови моки в `frontend/mocks/`;
   3. в описании PR напиши `CONTRACT CHANGE: …`. Второй исполнитель подтверждает изменение в ревью.

   Добавлять **новые необязательные** поля в ответы можно без этой процедуры.
3. **Ничего вне рамок** (раздел 2.3). Новую идею запиши в раздел `BACKLOG-LATER` файла `README.md` и продолжай по плану.
4. **Каждый шаг заканчивается проверкой.** Выполни команды из «Проверка». Если результат не совпадает с ожидаемым, исправь и проверь снова, только потом переходи дальше.
5. **Задача завершена полностью**, когда все пункты раздела 9 отмечены ✅.
6. **Git:** работай только в репозитории `~/Desktop/multilingual-books`. Это **отдельный** репозиторий: домашняя папка `~` сама является git-репозиторием (ветка `feat/ml`), её не используй и не меняй.
7. **Ветки, PR, коммиты:**
   - `main` всегда в рабочем состоянии.
   - Ветка на задачу: `be/BE-03-book-model`, `fe/FE-06-book-page`, `fix/BE-10-duplicate-order`.
   - PR в `main` ревьюит **другой** исполнитель, затем Squash and merge.
   - Описание PR:
     ```
     Task: BE-03 · Story: US-04
     What: ...
     How to test: (команды / шаги)
     GWT covered: Scenario 1, 2, 3
     Screenshots (FE): ...
     ```
   - Коммиты — Conventional Commits со ссылкой на задачу:
     ```
     feat(be): add BookEdition model and upload parser [BE-04][US-05A]
     fix(fe): keep reader position on alignment error [FE-12][US-09]
     test(be): cover duplicate translation request [BE-15][US-10A]
     docs: freeze API contract v1.0
     ```
     Типы: `feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `style`.
   - Ревьюер проверяет: соответствие контракту, наличие тестов (BE) или скриншотов состояний (FE), отсутствие секретов и `db.sqlite3` в коммите.
   - Одиночный исполнитель (агент) может коммитить напрямую в `main`, но соблюдает формат коммитов и после каждого шага прогоняет его проверку.
8. **Блокер** — то, что не даёт выполнить шаг по контракту. Запиши его в `docs/TEST-LOG.md` (раздел «Blockers»), сообщи второму исполнителю, а пока продолжай работу на моках или над следующей независимой задачей того же шага.

---

## 2. Цель и рамки

### 2.1. Цель MVP (Objectives O1–O5 из TSIS 5)

Работающий **локальный** веб-прототип:
- **Читатель** находит книгу и читает бесплатный фрагмент. Делает **одну тестовую покупку** через симулятор и получает доступ ко **всем** языковым изданиям. Открывает книгу из библиотеки, читает с сохранённым прогрессом и **переключает язык на том же сегменте**. Если перевода нет — оставляет **запрос перевода** и видит публичный счётчик.
- **Автор** создаёт профиль, загружает книгу и минимум два языковых издания с общими segment IDs. Система проверяет сопоставление перед публикацией.

| Objective | Как MVP его закрывает | Где проверяется |
|---|---|---|
| O1 — все 10 Must features через 13 Must-items Release 1, без блокирующих дефектов | все истории из 2.2 в статусе Done | раздел 9 |
| O2 — ≥ 2 демо-книги × 2 языка × ≥ 3 сегмента с общими ID | `python manage.py seed_demo` (BE-07) + загрузка через UI автора | шаг 7.3, раздел 9 |
| O3 — 12 переключений (2 книги × 3 сегмента × 2 направления): сегмент сохраняется, текст виден ≤ 2 с | FE-12 + BE-14 | 8.4, таблица O3 |
| O4 — ≥ 3 из 4 тестеров без подсказок проходят основной сценарий за ≤ 5 минут | весь UI | 8.5 |
| O5 — затраты USD 0 | только бесплатные инструменты, локальный запуск | раздел 9 |

### 2.2. В рамках MVP (Release 1 — 13 Must-items, 40 SP)

| ID | Story (кратко) | Pri | SP | Feature (TSIS 1+2) | Obj |
|---|---|---|---|---|---|
| US-01 | Account access (register/login/logout) | Must | 3 | F01 User registration and login | O1 |
| US-04 | Publish own book (author profile + upload form) | Must | 5 | F10 Author profile and book upload | O1, O2 |
| US-05A | Add language edition | Must | 2 | F04 Multiple language editions | O1, O2 |
| US-05B | Validate mapping and publish | Must | 3 | F04 | O1, O2 |
| US-03A | Book page (metadata, price, languages) | Must | 1 | F03 Book page with free sample | O1, O4 |
| US-03B | Free sample (full text locked) | Must | 2 | F03 | O1, O4 |
| US-02 | Find a book (search + filters + empty state) | Must | 3 | F02 Catalog with search and filters | O1, O4 |
| US-06 | Buy all editions once (simulated payment) | Must | 5 | F05 Purchase and payment | O1, O4 |
| US-07 | Open personal library | Must | 3 | F06 Personal library | O1, O4 |
| US-08 | Read and resume (font/size/theme + saved progress) | Must | 5 | F07 Reader with saved progress | O1, O4 |
| US-09 | Switch language in place (same segment, ≤ 2 s) | Must | 5 | F08 Instant language switching | O1, O3, O4 |
| US-10A | Submit translation request (one per reader/book/language) | Must | 2 | F09 Translation request and demand counter | O1, O4 |
| US-10B | Show demand counter | Must | 1 | F09 | O1, O4 |
| *US-11* | *View author statistics* | *Should* | *3* | *F11 Basic author statistics* | *Release 2 — делать только после того, как все Must приняты* |

Порядок этапов (из release plan TSIS 6–7; даты не используются):

| Этап | Истории | SP | Результат этапа |
|---|---|---|---|
| Этап 1 | US-01, US-04, US-05A, US-05B, US-03A | 14 | Автор готовит книгу на двух сопоставленных языках; читатель регистрируется и открывает страницу книги |
| Этап 2 | US-03B, US-02, US-06, US-07 | 13 | Читатель читает фрагмент, находит книгу, делает тестовую покупку, видит её в библиотеке |
| Этап 3 | US-08, US-09 | 10 | Читатель продолжает с сохранённого места и переключает язык на том же сегменте |
| Этап 4 | US-10A, US-10B + регрессия + приёмка | 3 | Запрос недостающего языка, счётчик спроса, весь MVP принят |
| Release 2 (опц.) | US-11 | 3 | Статистика автора |

### 2.3. Вне рамок (НЕ делать)

- Side-by-side синхронное чтение (Could).
- Автоматический заказ переводов и машинный перевод.
- Нативные мобильные приложения, синхронизация между устройствами.
- Автоматическая конвертация EPUB, DRM, реальные платежи (карты, переводы, подписки, возвраты, выплаты авторам).
- Social login, отправка email, восстановление пароля.
- Договоры с издательствами, массовый импорт, управление выплатами.
- Fallback на начало главы при переключении языка. **Запрещено:** если сегмента нет, показывается ошибка сопоставления.
- Публичный хостинг. Демо локальное.
- Локализация интерфейса. Интерфейс на английском; языки **контента** — `en`, `ru`, `kk`.

### 2.4. Definition of Done (для каждой истории)

История = Done, когда выполнено всё:
1. API и UI интегрированы и работают без моков (`USE_MOCKS = false`).
2. Все GWT-сценарии истории из раздела 7 проходят: BE — автотестами (8.1), FE — ручными кейсами (8.2) с отметкой ✅.
3. Проверки доступа и невалидного ввода работают (401/403/400/409/422 по контракту) и в API, и в UI.
4. Результаты записаны в `docs/TEST-LOG.md` (кейс, результат, дефект).
5. Нет открытых блокирующих дефектов.
6. Код в `main`, PR отревьюен другим исполнителем.
7. Незаконченная история остаётся в бэклоге, её SP не засчитываются.

---

## 3. Архитектура и окружение

### 3.1. Стек (зафиксирован в TSIS 5)

| Слой | Технология | Версия |
|---|---|---|
| Backend | Python + Django + Django REST Framework | Python 3.12/3.13, Django 5.1.x, DRF 3.15.x |
| CORS | django-cors-headers | 4.x |
| Изображения | Pillow | 10+ |
| БД | SQLite (`backend/db.sqlite3`, не коммитить) | встроенная |
| Документация API | drf-spectacular → `/api/schema/`, `/api/docs/` | 0.27+ |
| Frontend | чистые HTML5 + CSS3 + JavaScript (ES modules), **без фреймворков и сборщика** | — |
| Dev-сервер фронта | `python3 -m http.server 5500` | — |
| Тесты BE | Django `APITestCase` (`python manage.py test`) | — |
| Тесты FE | ручные кейсы 8.2 | — |

### 3.2. Структура репозитория `~/Desktop/multilingual-books`

```
multilingual-books/
├── README.md                  # запуск, демо-аккаунты, BACKLOG-LATER
├── .gitignore                 # .venv/, __pycache__/, db.sqlite3, media/, .env, .DS_Store
├── docs/
│   ├── API-CONTRACT.md        # копия раздела 5 этого плана; v1.0
│   ├── TEST-LOG.md            # журнал проверок, таблица O3, результаты O4, Blockers
│   ├── DEMO-SCRIPT.md         # сценарий демо (8.4 «Сквозной путь»)
│   └── screenshots/           # 375 px и 1280 px каждого экрана
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── config/                # settings.py, urls.py, wsgi.py, asgi.py
│   ├── core/                  # exceptions.py, permissions.py, pagination.py, testutils.py
│   ├── accounts/              # User, AuthorProfile, auth endpoints
│   ├── catalog/               # Language, Genre, Book, BookEdition, Segment; parsers.py, services.py
│   │   └── management/commands/seed_demo.py
│   ├── commerce/              # Order, Entitlement, симулятор оплаты, библиотека
│   ├── reading/               # ReadingProgress, ReaderSettings, BookOpenEvent, reader endpoints
│   ├── demand/                # TranslationRequest, счётчик спроса
│   └── fixtures/demo_texts/   # .txt демо-книг в формате ##SEG (тексты пишутся с нуля)
└── frontend/
    ├── index.html             # Каталог (US-02)
    ├── login.html  register.html
    ├── book.html              # Страница книги (US-03A, US-06, US-10A, US-10B)
    ├── sample.html            # Бесплатный фрагмент (US-03B)
    ├── library.html           # Библиотека (US-07)
    ├── reader.html            # Читалка (US-08, US-09, US-10A)
    ├── author/
    │   ├── index.html         # Мои книги (US-04)
    │   ├── profile.html       # Профиль автора (US-04)
    │   ├── book-edit.html     # Детали + издания + проверка + публикация (US-04, US-05A, US-05B)
    │   └── stats.html         # Release 2: статистика (US-11)
    ├── css/  base.css  components.css  reader.css
    ├── js/
    │   ├── config.js          # API_BASE, USE_MOCKS, MOCK_DELAY_MS
    │   ├── api.js             # fetch-обёртка, токен, нормализация ошибок, мок-режим
    │   ├── auth.js            # getUser(), requireAuth(role), logout()
    │   ├── ui.js              # renderLoading/Empty/Error, toast, qs()
    │   ├── header.js          # шапка с состоянием пользователя
    │   └── pages/             # catalog.js, book.js, sample.js, library.js, reader.js, login.js,
    │                          # register.js, author-books.js, author-profile.js,
    │                          # author-book-edit.js, author-stats.js
    ├── mocks/                 # JSON-ответы ровно по контракту (раздел 5)
    │   └── errors/            # ответы-ошибки по кодам 5.1
    └── assets/                # placeholder-cover.svg
```

### 3.3. Ключевые настройки backend

`backend/requirements.txt`:
```
Django>=5.1,<5.2
djangorestframework>=3.15,<3.16
django-cors-headers>=4.4
Pillow>=10.4
drf-spectacular>=0.27
```

`backend/.env.example`:
```
DJANGO_SECRET_KEY=change-me
DEBUG=1
CORS_ORIGINS=http://localhost:5500,http://127.0.0.1:5500
```

`config/settings.py` — обязательные элементы:
- Читать `.env` через `os.environ` (простая функция-загрузчик в `settings.py`; сторонние библиотеки не нужны).
- `INSTALLED_APPS`: `rest_framework`, `rest_framework.authtoken`, `corsheaders`, `drf_spectacular`, `core`, `accounts`, `catalog`, `commerce`, `reading`, `demand`.
- `MIDDLEWARE`: `corsheaders.middleware.CorsMiddleware` **первым**.
- `AUTH_USER_MODEL = "accounts.User"`.
- `CORS_ALLOWED_ORIGINS` из `CORS_ORIGINS`.
- `MEDIA_URL = "/media/"`, `MEDIA_ROOT = BASE_DIR / "media"`; при `DEBUG` раздавать media в `config/urls.py`.
- `REST_FRAMEWORK`:
  ```python
  REST_FRAMEWORK = {
      "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.TokenAuthentication"],
      "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
      "DEFAULT_PAGINATION_CLASS": "core.pagination.StandardPagination",  # page_size=12
      "EXCEPTION_HANDLER": "core.exceptions.api_exception_handler",
      "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
  }
  ```
- `config/urls.py`: все API под `api/v1/`, плюс `api/schema/` и `api/docs/`.

### 3.4. Взаимодействие frontend ↔ backend

- **Транспорт:** REST + JSON. Базовый URL: `http://127.0.0.1:8000/api/v1`.
  - Загрузка обложки и текстов — `multipart/form-data`.
  - Даты — строки ISO 8601 UTC.
  - Деньги — строка с 2 знаками (`"2.99"`), валюта `"USD"` (тестовая).
- **Аутентификация:** DRF `TokenAuthentication`.
  - `register` и `login` возвращают `token`. Frontend хранит токен в `localStorage["mb_token"]`, пользователя — в `localStorage["mb_user"]`.
  - Каждый запрос шлёт заголовок `Authorization: Token <key>`.
  - `logout` удаляет токен на сервере и в браузере.
  - Риск XSS для localStorage принят для локального демо. Поэтому весь пользовательский текст выводится **только** через `textContent`.
- **CORS:** разрешены origins из `.env`. Cookie не используются, CSRF не нужен.
- **Пагинация:** `{count, next, previous, results}`, `page_size = 12`.
- **Единый формат ошибки** — для всех 4xx, реализуется в `core/exceptions.py::api_exception_handler`:
  ```json
  {
    "error": {
      "code": "MAPPING_MISMATCH",
      "message": "Segment IDs do not match across editions.",
      "details": { "unmatched": { "ru": ["B1-S3"], "en": [] } }
    }
  }
  ```
  - Ошибки валидации DRF: `code = "VALIDATION_ERROR"`, `details` = словарь «поле → список сообщений».
  - Для специальных ошибок создай в `core/exceptions.py` класс `ApiError(status, code, message, details=None)`.
- **Медиа:** обложки по адресу `http://127.0.0.1:8000/media/covers/...`.

### 3.5. Мок-режим frontend

`frontend/js/config.js`:
```js
export const API_BASE = "http://127.0.0.1:8000/api/v1";
export const USE_MOCKS =
  new URLSearchParams(location.search).has("mock") || localStorage.mb_mock === "1";
export const MOCK_DELAY_MS = 300;
```

Правила `api.js` в мок-режиме:
- Путь превращается в имя файла: `GET /books/1/` → `mocks/GET__books__1.json`, `POST /orders/` → `mocks/POST__orders.json`. Функция `mockFileName(method, path)`: слэши → `__`, без начального и конечного `__`, query-строка отбрасывается.
- Ошибку можно вызвать параметром URL `?mock=1&mockerr=MAPPING_MISMATCH`. Тогда `api.js` отдаёт `mocks/errors/MAPPING_MISMATCH.json` со статусом из поля `status` этого файла.
- Моки — **точная копия** примеров раздела 5.

### 3.6. Запуск локально (перенести в README)

```bash
# Backend
cd ~/Desktop/multilingual-books/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo --reset
python manage.py runserver 8000
```

```bash
# Frontend (в другом терминале)
cd ~/Desktop/multilingual-books/frontend
python3 -m http.server 5500
# реальный API: http://127.0.0.1:5500/index.html
# моки:         http://127.0.0.1:5500/index.html?mock=1
```

Демо-аккаунты из `seed_demo`, пароль у всех `demo12345`:
- readers: `reader1@demo.local`, `reader2@demo.local`, `reader3@demo.local`;
- authors: `author1@demo.local`, `author2@demo.local`.

---

## 4. Модель данных

Общие правила:
- PK — `BigAutoField id`, если не указано другое.
- `created_at` — `auto_now_add`, `updated_at` — `auto_now`.
- Поведение при удалении указано явно.

### 4.1. Модели

**accounts.User** — наследует `AbstractUser`; `username = None`, `USERNAME_FIELD = "email"`, `REQUIRED_FIELDS = ["display_name"]`, свой `UserManager`.

| Поле | Тип | Ограничения |
|---|---|---|
| email | EmailField(254) | unique, обязательно, сохраняется в lower-case |
| password | хеш Django | валидаторы Django, минимум 8 символов |
| role | CharField(10) | choices `reader` / `author`, default `reader` |
| display_name | CharField(80) | обязательно, 1–80 символов |

Автор тоже может покупать и читать чужие книги. Роль `author` только добавляет доступ к `/author/*`.

**accounts.AuthorProfile**

| Поле | Тип | Ограничения |
|---|---|---|
| user | OneToOne → User | CASCADE; создаётся при регистрации с `role = author` |
| pen_name | CharField(120) | обязательно (по умолчанию `display_name`) |
| bio | TextField | blank, ≤ 2000 |

**catalog.Language**

| Поле | Тип | Ограничения |
|---|---|---|
| code | CharField(5) **PK** | `en`, `ru`, `kk` (создаются data-миграцией) |
| name | CharField(40) | `English`, `Русский`, `Қазақша` |

**catalog.Genre**

| Поле | Тип | Ограничения |
|---|---|---|
| slug | SlugField(40) **PK** | `fiction`, `poetry`, `non-fiction`, `fairy-tale`, `essay` (data-миграция) |
| name | CharField(60) | `Fiction`, `Poetry`, `Non-fiction`, `Fairy tale`, `Essay` |

**catalog.Book**

| Поле | Тип | Ограничения |
|---|---|---|
| author | FK → User | CASCADE, `related_name="books"`; у пользователя `role = author` |
| title | CharField(200) | обязательно |
| description | TextField | ≤ 3000; обязательно для публикации |
| genre | FK → Genre | PROTECT |
| original_language | FK → Language | PROTECT |
| price | DecimalField(8,2) | `CheckConstraint price >= 0` (`price_gte_0`) |
| cover | ImageField(`covers/`) | blank; ≤ 2 MB; jpg / png / webp |
| rights_declared | BooleanField | default False; для публикации должно быть True |
| rights_note | CharField(300) | blank; источник или разрешение |
| sample_segments | PositiveSmallIntegerField | default 2, допустимо 1–10 |
| status | CharField(10) | `draft` / `published`, default `draft`, индекс |
| created_at, updated_at | DateTimeField | auto |
| published_at | DateTimeField | null до публикации |

Индексы: `(status, genre)`, `title`.

**catalog.BookEdition**

| Поле | Тип | Ограничения |
|---|---|---|
| book | FK → Book | CASCADE, `related_name="editions"` |
| language | FK → Language | PROTECT |
| edition_title | CharField(200) | blank |
| is_original | BooleanField | вычисляется в `save()`: `language == book.original_language` |
| created_at | DateTimeField | auto |

Ограничение: `UniqueConstraint(book, language, name="uniq_edition_language")`.

**catalog.Segment**

| Поле | Тип | Ограничения |
|---|---|---|
| edition | FK → BookEdition | CASCADE, `related_name="segments"` |
| key | CharField(32) | regex `^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$`, например `B1-S2` |
| order | PositiveIntegerField | начинается с 1 |
| text | TextField | 1–20 000 символов, plain text, абзацы через `\n\n` |

Ограничения: `UniqueConstraint(edition, key)`, `UniqueConstraint(edition, order)`, индекс `(edition, order)`. Одинаковый `key` в разных изданиях одной книги обозначает один и тот же отрывок.

**commerce.Order**

| Поле | Тип | Ограничения |
|---|---|---|
| user | FK → User | CASCADE |
| book | FK → Book | PROTECT |
| amount | DecimalField(8,2) | копия `book.price` при создании |
| currency | CharField(3) | `"USD"` |
| status | CharField(10) | `pending` / `success` / `failed` / `cancelled` |
| payment_ref | UUIDField | unique, default `uuid4` |
| created_at, updated_at | DateTimeField | auto |

Ограничение: `UniqueConstraint(fields=["user", "book"], condition=Q(status="success"), name="uniq_success_order")`.

**commerce.Entitlement**

| Поле | Тип | Ограничения |
|---|---|---|
| user | FK → User | CASCADE |
| book | FK → Book | CASCADE |
| order | OneToOne → Order | PROTECT |
| granted_at | DateTimeField | auto |

Ограничение: `UniqueConstraint(user, book)`. Создаётся **только** при переходе заказа в `success`.

**reading.ReadingProgress**

| Поле | Тип | Ограничения |
|---|---|---|
| user | FK → User | CASCADE |
| book | FK → Book | CASCADE |
| language | FK → Language | PROTECT |
| segment_key | CharField(32) | существующий ключ в издании этого языка |
| updated_at | DateTimeField | auto_now |

Ограничение: `UniqueConstraint(user, book)`.

**reading.ReaderSettings**

| Поле | Тип | Ограничения |
|---|---|---|
| user | OneToOne → User | CASCADE |
| font_family | CharField(10) | `serif` / `sans` / `mono`, default `serif` |
| font_size | PositiveSmallIntegerField | 14–28, default 18 |
| theme | CharField(10) | `light` / `sepia` / `dark`, default `light` |
| line_height | DecimalField(3,2) | 1.20–2.00, default 1.60 |

**reading.BookOpenEvent** — данные для US-11.

| Поле | Тип | Ограничения |
|---|---|---|
| user | FK → User | CASCADE |
| book | FK → Book | CASCADE |
| language | FK → Language | PROTECT |
| opened_at | DateTimeField | auto |

Создаётся при `GET /reader/{book_id}/content/` не чаще одного раза за 30 минут на пару (user, book).

**demand.TranslationRequest**

| Поле | Тип | Ограничения |
|---|---|---|
| user | FK → User | CASCADE |
| book | FK → Book | CASCADE; только `published` |
| language | FK → Language | PROTECT; не должен совпадать с языком существующего издания |
| created_at | DateTimeField | auto |

Ограничение: `UniqueConstraint(user, book, language, name="uniq_translation_request")`.

### 4.2. ER-диаграмма

```mermaid
erDiagram
    USER ||--o| AUTHOR_PROFILE : "has (role=author)"
    USER ||--o{ BOOK : "writes"
    GENRE ||--o{ BOOK : "classifies"
    LANGUAGE ||--o{ BOOK : "original_language"
    BOOK ||--|{ BOOK_EDITION : "has 1..n (>=2 to publish)"
    LANGUAGE ||--o{ BOOK_EDITION : "language"
    BOOK_EDITION ||--|{ SEGMENT : "contains ordered"
    USER ||--o{ ORDER : "places"
    BOOK ||--o{ ORDER : "for"
    ORDER ||--o| ENTITLEMENT : "grants on success"
    USER ||--o{ ENTITLEMENT : "owns"
    BOOK ||--o{ ENTITLEMENT : "unlocks all editions"
    USER ||--o{ READING_PROGRESS : "tracks"
    BOOK ||--o{ READING_PROGRESS : "of"
    USER ||--o| READER_SETTINGS : "prefers"
    USER ||--o{ BOOK_OPEN_EVENT : "opens"
    BOOK ||--o{ BOOK_OPEN_EVENT : "opened"
    USER ||--o{ TRANSLATION_REQUEST : "requests"
    BOOK ||--o{ TRANSLATION_REQUEST : "missing edition of"
    LANGUAGE ||--o{ TRANSLATION_REQUEST : "wanted language"

    USER { bigint id PK string email UK string role string display_name }
    AUTHOR_PROFILE { bigint id PK bigint user_id FK string pen_name text bio }
    LANGUAGE { string code PK string name }
    GENRE { string slug PK string name }
    BOOK { bigint id PK bigint author_id FK string title decimal price string status bool rights_declared int sample_segments string genre_id FK string original_language_id FK }
    BOOK_EDITION { bigint id PK bigint book_id FK string language_id FK bool is_original }
    SEGMENT { bigint id PK bigint edition_id FK string key int order text text }
    ORDER { bigint id PK bigint user_id FK bigint book_id FK decimal amount string status uuid payment_ref UK }
    ENTITLEMENT { bigint id PK bigint user_id FK bigint book_id FK bigint order_id FK }
    READING_PROGRESS { bigint id PK bigint user_id FK bigint book_id FK string language_id FK string segment_key }
    READER_SETTINGS { bigint id PK bigint user_id FK string font_family int font_size string theme decimal line_height }
    BOOK_OPEN_EVENT { bigint id PK bigint user_id FK bigint book_id FK string language_id FK datetime opened_at }
    TRANSLATION_REQUEST { bigint id PK bigint user_id FK bigint book_id FK string language_id FK }
```

### 4.3. Формат текста издания (`catalog/parsers.py::parse_segmented_text`)

Файл `.txt`, UTF-8, ≤ 1 MB. Каждый сегмент начинается строкой-маркером `##SEG <key>`. Всё до следующего маркера — текст сегмента. `order` — порядок появления в файле.

```
##SEG B1-S1
It was a quiet morning in the steppe.

##SEG B1-S2
The wind carried the smell of wormwood...

##SEG B1-S3
...
```

Правила проверки. Любое нарушение даёт **400 `VALIDATION_ERROR`** с `details.file = ["Line N: ..."]`:
- первая непустая строка — маркер;
- `key` соответствует regex из 4.1;
- ключи в файле уникальны;
- текст сегмента после `strip()` не пустой;
- в файле минимум 1 сегмент. Для демо-книг (O2) — минимум 3.

Альтернативный вход для сидов и тестов — JSON:
```json
{"language": "ru", "segments": [{"key": "B1-S1", "text": "..."}]}
```

### 4.4. Правила публикации (`catalog/services.py::check_mapping(book)`)

Возвращает `{"ok": bool, "editions": [...], "all_keys_count": int, "unmatched": {lang: [keys]}, "reasons": [...]}`.

Публикация разрешена, только если выполнено всё:
1. `rights_declared` равно True, а `title`, `description`, `genre`, `price` заполнены. Иначе в `reasons` попадают `RIGHTS_NOT_DECLARED` и/или `MISSING_FIELDS`.
2. Изданий ≥ 2, и одно из них на `original_language`. Иначе — `NOT_ENOUGH_EDITIONS`.
3. Множества ключей во всех изданиях совпадают. Иначе — `MAPPING_MISMATCH`, а в `unmatched[lang]` — ключи из объединения, которых нет в этом издании.

При отказе книга остаётся `draft`. При успехе: `status = published`, `published_at = now()`.

---

## 5. API-контракт v1.0 (интерфейс между Rassul и Doni)

Обозначения: `🔓` — без аутентификации, `🔑` — нужен токен, `✍️` — токен и `role = author`. Префикс всех путей — `/api/v1`. Поля `*_at` в примерах — строки ISO 8601 UTC (`<iso>`).

### 5.1. Коды ошибок

| HTTP | code | Когда |
|---|---|---|
| 400 | `VALIDATION_ERROR` | невалидные поля или файл (`details` = поле → сообщения) |
| 400 | `LANGUAGE_AVAILABLE` | запрос перевода на язык, издание которого уже есть |
| 401 | `AUTH_REQUIRED` | нет токена или он недействителен |
| 401 | `INVALID_CREDENTIALS` | неверный email или пароль |
| 403 | `ROLE_REQUIRED` | эндпоинт автора вызывает reader |
| 403 | `NOT_OWNER` | автор меняет или смотрит чужую книгу |
| 403 | `NOT_OWNED` | полный текст без покупки |
| 404 | `NOT_FOUND` | ресурса нет, или это черновик чужого автора, или чужой заказ |
| 404 | `EDITION_NOT_FOUND` | у книги нет издания на этом языке |
| 404 | `SEGMENT_NOT_FOUND` | в целевом издании нет сегмента (ошибка сопоставления) |
| 409 | `EMAIL_TAKEN` | повторная регистрация |
| 409 | `DUPLICATE_LANGUAGE` | повторное издание на том же языке |
| 409 | `ALREADY_OWNED` | покупка уже купленной книги |
| 409 | `ORDER_FINAL` | смена результата завершённого заказа на **другой** результат |
| 409 | `BOOK_PUBLISHED` | добавление или удаление издания у опубликованной книги |
| 422 | `PUBLISH_BLOCKED` | правила 4.4 не выполнены (`details.reasons`, `details.unmatched`) |

Файл мока ошибки `frontend/mocks/errors/<CODE>.json` имеет вид:
```json
{"status": 422, "body": {"error": {"code": "PUBLISH_BLOCKED", "message": "...", "details": {}}}}
```

### 5.2. Справочники

**GET `/languages/`** 🔓 → 200
```json
[{"code":"en","name":"English"},{"code":"ru","name":"Русский"},{"code":"kk","name":"Қазақша"}]
```

**GET `/genres/`** 🔓 → 200
```json
[{"slug":"essay","name":"Essay"},{"slug":"fairy-tale","name":"Fairy tale"},{"slug":"fiction","name":"Fiction"},
 {"slug":"non-fiction","name":"Non-fiction"},{"slug":"poetry","name":"Poetry"}]
```

### 5.3. Аутентификация — US-01

**POST `/auth/register/`** 🔓
```json
// request
{"email":"reader1@demo.local","password":"demo12345","display_name":"Aru","role":"reader"}
// 201
{"user":{"id":3,"email":"reader1@demo.local","display_name":"Aru","role":"reader"},
 "token":"9944b09199c62bcf9418ad846dd0e4bbdfc6ee4b"}
```
- 400 `VALIDATION_ERROR` — неверный email, слабый пароль, `role` не из списка.
- 409 `EMAIL_TAKEN` — второй аккаунт не создаётся.
- При `role = author` создаётся `AuthorProfile(pen_name = display_name)`.

**POST `/auth/login/`** 🔓
```json
// request
{"email":"reader1@demo.local","password":"demo12345"}
// 200
{"user":{"id":3,"email":"reader1@demo.local","display_name":"Aru","role":"reader"},"token":"9944b0..."}
```
- 401 `INVALID_CREDENTIALS` — токен не создаётся, приватных данных в ответе нет.

**POST `/auth/logout/`** 🔑 → 204, тела нет. Токен удаляется; следующий запрос с ним → 401.

**GET `/auth/me/`** 🔑 → 200 `{"id":3,"email":"...","display_name":"Aru","role":"reader"}`. Без токена → 401.

### 5.4. Каталог и страница книги — US-02, US-03A, US-03B, US-10B

**GET `/books/?q=&language=&genre=&page=`** 🔓 — только `status = published`.
- `q` — `icontains` по `title`, `author.author_profile.pen_name` или `author.display_name`. Пробелы обрезаются, длина ≤ 100.
- `language` — код. Книга подходит, если у неё **есть издание** на этом языке.
- `genre` — slug.
- Фильтры объединяются по AND. Сортировка — `-published_at`.

```json
// 200
{
  "count": 1, "next": null, "previous": null,
  "results": [{
    "id": 1, "title": "Steppe Morning", "author_name": "A. Nurlan",
    "genre": {"slug":"fiction","name":"Fiction"},
    "price": "2.99", "currency": "USD",
    "cover_url": null,
    "languages": ["en","ru"], "original_language": "en"
  }]
}
```
Если ничего не найдено — 200 с `"results": []`.

**GET `/books/{id}/`** 🔓. Токен необязателен; если он есть, заполняются `owned`, `is_mine`, `requested_by_me`.
```json
// 200
{
  "id": 1, "title": "Steppe Morning", "description": "A short story about...",
  "author_name": "A. Nurlan", "author_id": 5,
  "genre": {"slug":"fiction","name":"Fiction"},
  "price": "2.99", "currency": "USD", "cover_url": null,
  "original_language": "en", "status": "published",
  "editions": [
    {"language":"en","language_name":"English","edition_title":"Steppe Morning","is_original":true,"segment_count":3},
    {"language":"ru","language_name":"Русский","edition_title":"Утро в степи","is_original":false,"segment_count":3}
  ],
  "missing_languages": [
    {"language":"kk","language_name":"Қазақша","request_count":3,"requested_by_me":false}
  ],
  "sample_segments": 2,
  "owned": false,
  "is_mine": false
}
```
- `missing_languages` = все `Language` минус языки изданий.
- Чужой черновик → 404 `NOT_FOUND`. Свой черновик автор видит со `status: "draft"`.

**GET `/books/{id}/sample/?lang=en`** 🔓 — US-03B
```json
// 200
{"book_id":1,"language":"en","total_segments":3,
 "segments":[{"key":"B1-S1","order":1,"text":"..."},{"key":"B1-S2","order":2,"text":"..."}],
 "locked":true}
```
- Возвращает только первые `sample_segments` сегментов по `order`. Остальные сегменты в этот ответ не попадают никогда.
- `locked = total_segments > sample_segments`.
- Если `lang` не указан — используется `original_language`. Если издания на этом языке нет → 404 `EDITION_NOT_FOUND`.

### 5.5. Кабинет автора — US-04, US-05A, US-05B (все ✍️; reader → 403 `ROLE_REQUIRED`)

**GET `/author/profile/`** → 200 `{"pen_name":"A. Nurlan","bio":"...","email":"author1@demo.local"}`

**PATCH `/author/profile/`** → тело `{"pen_name":"...","bio":"..."}`, ответ 200 с тем же объектом.

**GET `/author/books/`** → 200, только свои книги:
```json
[{"id":1,"title":"Steppe Morning","status":"published","languages":["en","ru"],"updated_at":"<iso>"}]
```

**POST `/author/books/`** — `multipart/form-data`.
- Поля: `title*`, `description`, `genre*` (slug), `original_language*` (code), `price*` (≥ 0), `cover`, `rights_declared` (`true` / `false`), `rights_note`, `sample_segments` (1–10).
- 201 → объект книги автора (см. ниже) со `status: "draft"`.
- 400 `VALIDATION_ERROR`, например:
  ```json
  {"error":{"code":"VALIDATION_ERROR","message":"Invalid input.",
   "details":{"title":["This field is required."],"price":["Ensure this value is greater than or equal to 0."]}}}
  ```

**GET `/author/books/{id}/`** → 200. Объект книги автора: все поля из `GET /books/{id}/` плюс `rights_declared`, `rights_note`, `can_publish` (bool), `publish_blockers` (например `["NOT_ENOUGH_EDITIONS"]`).

**PATCH `/author/books/{id}/`** — те же поля, что в POST, частично. `original_language` у опубликованной книги не меняется.
- Чужая книга → **403 `NOT_OWNER`**, данные не меняются.

**POST `/author/books/{id}/editions/`** — `multipart` (`language*`, `edition_title`, `file*` в формате .txt по 4.3) **или** JSON (4.3). Только для `draft`.
```json
// 201
{"language":"ru","language_name":"Русский","edition_title":"Утро в степи","is_original":false,
 "segment_count":3,"segment_keys":["B1-S1","B1-S2","B1-S3"]}
```
- 409 `DUPLICATE_LANGUAGE`.
- 400 `VALIDATION_ERROR` с `details.file`.
- 409 `BOOK_PUBLISHED`.

**DELETE `/author/books/{id}/editions/{lang}/`** → 204. Только для `draft`; иначе 409 `BOOK_PUBLISHED`.

**GET `/author/books/{id}/mapping-check/`** → 200. Ничего не изменяет.
```json
{"ok":false,"editions":["en","ru"],"all_keys_count":3,"unmatched":{"en":[],"ru":["B1-S3"]},"reasons":["MAPPING_MISMATCH"]}
```

**POST `/author/books/{id}/publish/`**
- 200 → объект книги автора со `status: "published"` и `published_at`.
- 422 → книга остаётся `draft`:
  ```json
  {"error":{"code":"PUBLISH_BLOCKED","message":"Book cannot be published.",
   "details":{"reasons":["MAPPING_MISMATCH"],"unmatched":{"en":[],"ru":["B1-S3"]}}}}
  ```

**GET `/author/books/{id}/stats/`** — Release 2, US-11.
```json
{"book_id":1,"successful_sales":2,"openings":3,"by_language":{"en":2,"ru":1}}
```
Чужая книга → 403 `NOT_OWNER`.

### 5.6. Покупка и библиотека — US-06, US-07 (все 🔑)

**POST `/orders/`** — тело `{"book_id": 1}`
```json
// 201
{"id":17,"book_id":1,"amount":"2.99","currency":"USD","status":"pending",
 "payment_ref":"6f1c2c9e-0c7a-4c55-9a5e-3f8f1f2b9b10","created_at":"<iso>"}
```
- 409 `ALREADY_OWNED`.
- 404 `NOT_FOUND` — книга не опубликована.
- Если у пользователя уже есть `pending`-заказ на эту книгу → 200 и **этот же** заказ.

**POST `/orders/{id}/simulate/`** — тело `{"result": "success" | "failure" | "cancelled"}`. Это симулятор, реальных денег нет.
- `pending → success`, в `transaction.atomic()` создаётся Entitlement. Ответ 200:
  ```json
  {"id":17,"status":"success","entitlement":{"book_id":1,"granted_at":"<iso>"}}
  ```
- `pending → failure` / `cancelled` → 200 `{"id":17,"status":"failed","entitlement":null}` (для отмены `"cancelled"`). Права не выдаются.
- Повтор того же результата → 200 с тем же ответом. Второго Entitlement и второго success-заказа не появляется.
- Повтор с **другим** результатом → 409 `ORDER_FINAL`.
- Чужой заказ → 404 `NOT_FOUND`.

**GET `/library/`** → 200
```json
[{"book_id":1,"title":"Steppe Morning","author_name":"A. Nurlan","cover_url":null,
  "languages":["en","ru"],
  "progress":{"language":"ru","segment_key":"B1-S2","updated_at":"<iso>"},
  "granted_at":"<iso>"}]
```
- Каждая книга — ровно один раз.
- `progress: null`, если книгу не открывали.
- Сортировка: сначала по `progress.updated_at` (по убыванию, `null` в конце), затем `-granted_at`.

### 5.7. Читалка — US-08, US-09 (все 🔑; доступ — Entitlement **или** автор книги)

**GET `/reader/{book_id}/content/?lang=ru`** → 200
```json
{"book_id":1,"language":"ru","edition_title":"Утро в степи","available_languages":["en","ru"],
 "segments":[{"key":"B1-S1","order":1,"text":"..."},{"key":"B1-S2","order":2,"text":"..."},{"key":"B1-S3","order":3,"text":"..."}]}
```
- 403 `NOT_OWNED`; 404 `EDITION_NOT_FOUND`.
- Если `lang` не указан: язык из `ReadingProgress`, иначе `original_language`.
- Создаёт `BookOpenEvent` (с троттлингом).
- Не больше 5 SQL-запросов (`select_related` / `prefetch_related`).

**GET `/reader/{book_id}/segments/{key}/?lang=ru`** → 200
```json
{"book_id":1,"language":"ru","key":"B1-S2","order":2,"text":"..."}
```
- 404 `SEGMENT_NOT_FOUND` — **не возвращать другой сегмент**.
- 404 `EDITION_NOT_FOUND`; 403 `NOT_OWNED`.

**GET `/reader/{book_id}/progress/`** → 200 `{"language":"ru","segment_key":"B1-S2","updated_at":"<iso>"}` или 200 `null`.

**PUT `/reader/{book_id}/progress/`** — тело `{"language":"ru","segment_key":"B1-S2"}` → 200 с тем же объектом.
- 400 `VALIDATION_ERROR`, если ключа нет в издании.
- 403 `NOT_OWNED`.

**GET `/reader/settings/`** → 200 `{"font_family":"serif","font_size":18,"theme":"light","line_height":"1.60"}`. При первом запросе создаётся запись с значениями по умолчанию.

**PUT `/reader/settings/`** — то же тело → 200. Значения вне диапазонов → 400 `VALIDATION_ERROR`.

### 5.8. Спрос на переводы — US-10A, US-10B

**POST `/books/{id}/translation-requests/`** 🔑 — тело `{"language":"kk"}`
```json
// 201 — новый запрос
{"book_id":1,"language":"kk","requested_by_me":true,"request_count":4,"created":true}
// 200 — повтор, дубликат НЕ создан
{"book_id":1,"language":"kk","requested_by_me":true,"request_count":4,"created":false}
```
- 400 `LANGUAGE_AVAILABLE`.
- 401 `AUTH_REQUIRED`.
- 404 `NOT_FOUND` — книга не опубликована.

**GET `/books/{id}/demand/`** 🔓 (с токеном заполняется `requested_by_me`)
```json
[{"language":"kk","language_name":"Қазақша","request_count":3,"requested_by_me":false}]
```

### 5.9. Сводка эндпоинтов

| # | Method | Path | Auth | US | BE | FE |
|---|---|---|---|---|---|---|
| 1 | GET | /languages/ | 🔓 | все | BE-02 | FE-03, FE-04, FE-08 |
| 2 | GET | /genres/ | 🔓 | US-02, US-04 | BE-02 | FE-03, FE-08 |
| 3 | POST | /auth/register/ | 🔓 | US-01 | BE-01 | FE-02 |
| 4 | POST | /auth/login/ | 🔓 | US-01 | BE-01 | FE-02 |
| 5 | POST | /auth/logout/ | 🔑 | US-01 | BE-01 | FE-02 |
| 6 | GET | /auth/me/ | 🔑 | US-01 | BE-01 | FE-00, FE-02 |
| 7 | GET | /books/ | 🔓 | US-02 | BE-09 | FE-08 |
| 8 | GET | /books/{id}/ | 🔓 | US-03A, US-10B | BE-06, BE-16 | FE-06, FE-14 |
| 9 | GET | /books/{id}/sample/ | 🔓 | US-03B | BE-08 | FE-07 |
| 10 | GET/PATCH | /author/profile/ | ✍️ | US-04 | BE-03 | FE-03 |
| 11 | GET/POST | /author/books/ | ✍️ | US-04 | BE-03 | FE-03 |
| 12 | GET/PATCH | /author/books/{id}/ | ✍️ | US-04 | BE-03 | FE-03 |
| 13 | POST | /author/books/{id}/editions/ | ✍️ | US-05A | BE-04 | FE-04 |
| 14 | DELETE | /author/books/{id}/editions/{lang}/ | ✍️ | US-05A | BE-04 | FE-04 |
| 15 | GET | /author/books/{id}/mapping-check/ | ✍️ | US-05B | BE-05 | FE-05 |
| 16 | POST | /author/books/{id}/publish/ | ✍️ | US-05B | BE-05 | FE-05 |
| 17 | POST | /orders/ | 🔑 | US-06 | BE-10 | FE-09 |
| 18 | POST | /orders/{id}/simulate/ | 🔑 | US-06 | BE-10 | FE-09 |
| 19 | GET | /library/ | 🔑 | US-07 | BE-11 | FE-10 |
| 20 | GET | /reader/{book_id}/content/ | 🔑 | US-08, US-09 | BE-12 | FE-11, FE-12 |
| 21 | GET | /reader/{book_id}/segments/{key}/ | 🔑 | US-09 | BE-14 | FE-12 |
| 22 | GET/PUT | /reader/{book_id}/progress/ | 🔑 | US-07, US-08 | BE-13 | FE-11 |
| 23 | GET/PUT | /reader/settings/ | 🔑 | US-08 | BE-13 | FE-11 |
| 24 | POST | /books/{id}/translation-requests/ | 🔑 | US-10A | BE-15 | FE-13 |
| 25 | GET | /books/{id}/demand/ | 🔓 | US-10B | BE-16 | FE-14 |
| 26 | GET | /author/books/{id}/stats/ | ✍️ | US-11 (R2) | BE-20 | FE-17 |

---

## 6. Frontend-спецификация (Doni)

### 6.1. Общие правила UI

- **Состояния** на каждом экране с данными: `loading` (скелетон, показывается, если ответ дольше 150 ms), `empty` (текст + действие), `error` (`error.message` + кнопка «Retry»), `success`. Реализованы в `ui.js`: `renderLoading(el)`, `renderEmpty(el, text, action?)`, `renderError(el, err, onRetry)`.
- **Ответ 401** на приватный запрос → `auth.logout({silent:true})` и переход на `login.html?next=<текущий URL>`.
- **Ответ 403 `ROLE_REQUIRED`** → экран «Author account required».
- **Безопасность:** пользовательские данные выводятся только через `textContent`. `innerHTML` — только для статичных шаблонов без данных.
- **Адаптивность:** mobile-first, брейкпоинты 600 px и 960 px. Каталог: сетка в 1 / 2 / 4 колонки. Текст в читалке: `max-width: 68ch`.
- **Доступность:**
  - семантические теги, `<label for>` у всех полей, ошибки через `aria-describedby`;
  - `:focus-visible`, контраст ≥ 4.5:1 во всех темах;
  - `aria-live="polite"` для тостов и счётчика спроса, `role="alert"` для ошибки сопоставления;
  - клавиатура: Tab, Enter; Esc закрывает модалки, фокус остаётся внутри модалки;
  - `lang` на контейнере текста (`<article lang="ru">`).
- **Шрифты:** системные стеки; кириллица и казахские буквы ә ғ қ ң ө ұ ү һ і должны отображаться.
- **Шапка (`header.js`):** логотип → каталог; «Catalog», «My library» (🔑), «Author» (✍️). Справа «Log in / Sign up» или «<display_name> · Log out».
- **Тосты:** `ui.toast(message, type)`, где `type` — `success` / `error` / `info`. Исчезают через 3 секунды.

### 6.2. Экраны

| Экран | Файл | US | Эндпоинты (5.9) | Элементы и состояния |
|---|---|---|---|---|
| Каталог | `index.html` + `pages/catalog.js` | US-02 | 1, 2, 7 | Поиск (debounce 300 ms + Enter), select «Language», select «Genre», «Clear filters», сетка карточек (обложка или плейсхолдер, title, author, цена, бейджи языков), «Prev / Next». Фильтры синхронизированы с URL (`?q=&language=&genre=&page=`). **Empty:** «No books match your search.» + «Clear filters» |
| Регистрация | `register.html` | US-01 | 3 | email, password (≥ 8), display name, radio Reader / Author. Ошибки под полями из `details`. `EMAIL_TAKEN` → «This email is already registered. Log in?» |
| Вход | `login.html` | US-01 | 4, 6 | email, password. `INVALID_CREDENTIALS` — над формой. После входа — редирект на `next` или в каталог |
| Страница книги | `book.html?id=` | US-03A, US-06, US-10A, US-10B | 8, 17, 18, 24, 25 | Обложка, title, author, genre, price, description. **Блок «Languages»:** доступные языки (бейдж «Original» у оригинала) и недоступные (серые, «Unavailable», «N readers want this», «Request translation» или «Requested ✓»). Кнопки действий: «Read sample» — всегда; «Buy for $X» — если `!owned && !is_mine`; «Open in reader» — если `owned` или `is_mine` |
| Модалка оплаты | `book.html` (компонент `payment-modal`) | US-06 | 17, 18 | Заголовок «Test payment — no real money», сумма, кнопки **Pay (success)**, **Simulate failure**, **Cancel**. **Success:** «Purchase complete — all N editions unlocked» + «Open in reader» / «Go to library». **Failure / Cancel:** «Payment failed / cancelled. You were not charged.», кнопка «Buy» остаётся. Во время запроса кнопки заблокированы |
| Фрагмент | `sample.html?id=&lang=` | US-03B | 8, 9 | Переключатель языка среди изданий, сегменты фрагмента. Затем блок-замок: «The rest of the book is locked. Buy once — read in all languages.» + «Buy» → `book.html?id=..#buy` (открывает модалку) |
| Библиотека | `library.html` | US-07 | 19 | Карточки купленных книг (каждая один раз): «Continue · RU · segment 2» или «Start reading». **Empty:** «Your library is empty» + «Browse catalog» |
| Читалка | `reader.html?book=&lang=#seg=` | US-08, US-09, US-10A | 8, 20–25 | Верхняя панель: «← Library», title, **селектор языка**, кнопка «Aa». Сегменты: `<section class="seg" data-key="B1-S2" id="seg-B1-S2">`. Панель настроек: font (Serif / Sans / Mono), size (− / +, 14–28), theme (Light / Sepia / Dark), line height. Нижняя строка: «Segment 2 / 3». `NOT_OWNED` → «You don't own this book» + «Buy». `EDITION_NOT_FOUND` → открыть оригинал + тост |
| Мои книги | `author/index.html` | US-04 | 11 | Таблица: title, status (Draft / Published), languages, updated, «Edit». Кнопка «New book». **Empty:** «You have no books yet» |
| Профиль автора | `author/profile.html` | US-04 | 10 | pen name, bio (счётчик символов), «Save» |
| Редактор книги | `author/book-edit.html?id=` (без `id` — создание) | US-04, US-05A, US-05B | 1, 2, 12–16 | **Шаг 1 «Details»:** title, description, genre, original language, price (≥ 0, step 0.01), cover (превью; размер и тип проверяются до отправки), чекбокс «I confirm I own or have permission to publish this text and its translations», rights note, sample segments. **Шаг 2 «Editions»:** список изданий (язык, title, количество сегментов, «Delete» для draft); форма «Add edition»: select только с ещё не добавленными языками, файл .txt, edition title. 409 → «An edition in this language already exists». **Шаг 3 «Check & publish»:** «Check mapping» → таблица по языкам ✅ / ❌ с недостающими ключами; «Publish» активна только при `can_publish`. 422 → тот же список и бейдж «Still a draft» |
| Статистика (R2) | `author/stats.html?id=` | US-11 | 26 | Две крупные цифры: «Successful test sales», «Openings» + разбивка по языкам |

### 6.3. Переключение языка на том же сегменте (US-09, O3) — реализовать точно так

1. **Текущий якорь** — первый `.seg`, верхний край которого ниже шапки. Определяется через `IntersectionObserver` с `rootMargin: "-64px 0px -60% 0px"` и хранится в `state.anchorKey`.
2. При выборе языка `X` в селекторе:
   1. `t0 = performance.now()`.
   2. Взять издание `X` из кэша `state.editions[X]`; если его нет — `GET /reader/{id}/content/?lang=X`. Сразу после первого открытия книги загрузи все доступные издания в фоне (`requestIdleCallback`, запасной вариант — `setTimeout`).
   3. Проверить, что в `X` есть сегмент с ключом `state.anchorKey`. Если кэша нет, допустим запрос `GET /reader/{id}/segments/{key}/?lang=X`.
   4. **Сегмент есть:**
      - перерисовать `<article lang="X">`;
      - `document.getElementById("seg-" + key).scrollIntoView({block: "start"})`;
      - добавить класс `.seg--flash` на 1.5 с;
      - настройки шрифта и темы не трогать;
      - `history.replaceState` → `?book=<id>&lang=X#seg=<key>`;
      - сразу отправить `PUT progress`.
   5. **Сегмента нет** (404 `SEGMENT_NOT_FOUND` или ключа нет в кэше):
      - **ничего не перерисовывать**;
      - показать баннер `role="alert"`: «Alignment error: this passage is missing in <Language>. You stay on the current text.»;
      - вернуть селектор на текущий язык, позицию не менять.

      **Переход к началу главы запрещён.**
   6. `t1 = performance.now()`, затем `console.info("[switch]", from, to, key, Math.round(t1 - t0) + "ms")`. Если больше 2000 ms — тост-предупреждение. Эти логи — доказательство O3.
3. **Недоступные языки** (из `missing_languages`) видны в селекторе как `disabled` с подписью «Unavailable · N requests». Рядом кнопка «Request translation». Текущий текст остаётся на экране.
4. Переключение не требует покупки: одна Entitlement открывает все издания.
5. Клавиши: `Alt+L` фокусирует селектор языка, `Esc` закрывает открытые панели.

### 6.4. Прогресс и настройки (US-08)

- **Открытие** `reader.html?book=1`:
  1. Параллельно запросить `GET /reader/settings/`, `GET /reader/{id}/progress/` и `GET /books/{id}/`.
  2. Выбрать язык: из URL, иначе `progress.language`, иначе `original_language`.
  3. Загрузить `content`.
  4. Применить настройки через CSS-переменные `--reader-font`, `--reader-size`, `--reader-lh` и класс темы на `<body>`.
  5. Прокрутить к `#seg=` из URL, иначе к `progress.segment_key`.
- **Прогресс:** при смене `anchorKey` — debounce 1.5 с, затем `PUT`. На `pagehide` — `fetch(..., {method: "PUT", keepalive: true})`.
- **Настройки:** при изменении — `PUT /reader/settings/` с debounce 500 ms плюс копия в `localStorage.mb_reader_settings`. Копия применяется до ответа сервера, чтобы не было мигания.
- **Критерий:** закрыть вкладку на сегменте 2 с размером 22 и тёмной темой → открыть снова → сегмент 2 вверху, размер 22, тема тёмная.

---

## 7. Порядок выполнения

Каждый шаг содержит:
- задачи BE (Rassul) и FE (Doni) с ID;
- что сделать (файлы, команды);
- критерии приёмки — сценарии Given / When / Then из TSIS 6–7;
- проверку и условие «Готово, когда».

Колонка «Зависит от» — задачи, которые должны быть смержены **до начала** задачи. Колонка «Интеграция с» (только FE) — BE-задача, после мержа которой FE-задача переключается с моков на реальный API.

### Шаг 7.0. Создание репозитория и каркаса

| ID | Кто | Зависит от | Что сделать |
|---|---|---|---|
| BE-00 | Rassul | — | Создать репозиторий и backend-каркас (команды ниже). Приложения: `core`, `accounts`, `catalog`, `commerce`, `reading`, `demand`. Настройки по 3.3. `core/exceptions.py` (единый формат ошибок, `ApiError`), `core/pagination.py` (`StandardPagination`, `page_size = 12`), `core/permissions.py` (`IsAuthor`, `IsBookOwner`). Заглушка `GET /api/v1/health/` → `{"status":"ok"}`. Файлы `.gitignore`, `README.md` (разделы Setup, Run, Demo accounts, BACKLOG-LATER), `docs/TEST-LOG.md` (разделы Results, O3 table, O4 user test, Blockers) |
| FE-00 | Doni | — | Создать frontend-каркас по 3.2: `css/base.css` (CSS-переменные цветов для light / sepia / dark, отступы, типографика), `css/components.css` (кнопки, поля, карточки, бейджи, модалка, тост, баннер, скелетон), `js/config.js`, `js/api.js` (токен, `Authorization`, ошибки нормализуются в `{status, code, message, details}`, мок-режим 3.5), `js/auth.js`, `js/ui.js`, `js/header.js`. Тестовая страница `index.html` с шапкой |

Команды BE-00:
```bash
mkdir -p ~/Desktop/multilingual-books && cd ~/Desktop/multilingual-books
git init -b main
mkdir -p backend frontend docs/screenshots
cd backend
python3 -m venv .venv && source .venv/bin/activate
printf "Django>=5.1,<5.2\ndjangorestframework>=3.15,<3.16\ndjango-cors-headers>=4.4\nPillow>=10.4\ndrf-spectacular>=0.27\n" > requirements.txt
pip install -r requirements.txt
django-admin startproject config .
for app in core accounts catalog commerce reading demand; do python manage.py startapp $app; done
```

**Важно:** `accounts.User` и `AUTH_USER_MODEL` создаются **до первой** `migrate` (в BE-01). В BE-00 миграции не запускай.

**Проверка:**
```bash
cd ~/Desktop/multilingual-books/backend && source .venv/bin/activate
python manage.py check
python manage.py runserver 8000 &
curl -s http://127.0.0.1:8000/api/v1/health/
curl -s http://127.0.0.1:8000/api/v1/nope/
kill %1
```
- `check` выдаёт `System check identified no issues`.
- `health` отвечает `{"status":"ok"}`.
- Несуществующий путь отвечает 404 в формате `{"error":{"code":"NOT_FOUND",...}}`. Для этого в `config/urls.py` задай `handler404`, возвращающий JSON для путей `/api/`.
- Frontend: `python3 -m http.server 5500` → `http://127.0.0.1:5500/index.html` показывает шапку без ошибок в консоли на ширине 375 px и 1280 px.

**Готово, когда:** первый коммит `chore: bootstrap backend and frontend skeleton [BE-00][FE-00]` в `main`; все проверки выше пройдены.

### Шаг 7.1. Заморозка контракта и моки

| ID | Кто | Зависит от | Что сделать |
|---|---|---|---|
| BE-00a | Rassul | BE-00 | Скопировать раздел 5 этого плана в `docs/API-CONTRACT.md`, заголовок `API Contract v1.0` |
| FE-01 | Doni | FE-00, BE-00a | Создать моки для всех 26 эндпоинтов из 5.9 (успешные ответы — точные копии примеров раздела 5; для эндпоинтов с параметрами — файлы для `id = 1`) и `mocks/errors/<CODE>.json` для каждого кода из 5.1. Проверить контракт и подтвердить его в ревью PR BE-00a |

**Проверка:** открыть каждый HTML-файл с `?mock=1`: ни одного 404 на файлы моков в DevTools → Network. В консоли выполнить `await (await import('./js/api.js')).api.get('/books/1/')` — объект совпадает с примером 5.4.

**Готово, когда:** `docs/API-CONTRACT.md` v1.0 и `frontend/mocks/` в `main`. С этого момента контракт меняется только по правилу 1.2.

### Шаг 7.2. Этап 1 — аккаунты, книга автора, издания, публикация, страница книги (US-01, US-04, US-05A, US-05B, US-03A · 14 SP)

**Цель этапа:** автор готовит разрешённую книгу на двух сопоставленных языках; читатель регистрируется и открывает страницу книги.

#### Backend (Rassul)

| ID | Story | Зависит от | Что сделать | Критерии приёмки (GWT) — каждый покрыт тестом |
|---|---|---|---|---|
| BE-01 | US-01 | BE-00 | `accounts.User` (4.1) + `UserManager` (`create_user`, `create_superuser` по email), `AuthorProfile`, `AUTH_USER_MODEL`, первая `makemigrations` / `migrate`. Эндпоинты `/auth/register/`, `/auth/login/`, `/auth/logout/`, `/auth/me/` (5.3); токены через `rest_framework.authtoken` | **Sc.1:** Given нет аккаунта, When регистрируюсь с валидными email и паролем и вхожу, Then `me` возвращает мой аккаунт; после logout приватные эндпоинты → 401. **Sc.2:** Given аккаунт есть, When неверный пароль, Then 401 `INVALID_CREDENTIALS`, токен не создан, приватных данных нет. **Sc.3:** Given email зарегистрирован, When регистрируюсь снова, Then 409 `EMAIL_TAKEN`, второго аккаунта нет. **Доп.:** `role = author` создаёт `AuthorProfile` |
| BE-02 | все | BE-01 | `Language`, `Genre` + data-миграции (5.2), `GET /languages/`, `GET /genres/` | Оба эндпоинта возвращают ровно данные 5.2 |
| BE-03 | US-04 | BE-01, BE-02 | `Book` (4.1, CheckConstraint), `GET/PATCH /author/profile/`, `GET/POST /author/books/`, `GET/PATCH /author/books/{id}/` (5.5), права `IsAuthor`, `IsBookOwner`, проверка обложки (≤ 2 MB, jpg / png / webp), поля `can_publish` / `publish_blockers` (на этом шаге из `check_mapping` после BE-05; до этого — `false` / `["NOT_ENOUGH_EDITIONS"]`) | **Sc.1:** Given я автор с разрешённым текстом, When отправляю все обязательные поля и подтверждаю права, Then книга принадлежит моему профилю (`draft`) и может перейти к настройке изданий. **Sc.2:** Given я редактирую черновик, When не указываю title, Then 400 с ошибкой поля title. **Sc.3:** Given книга другого автора, When пытаюсь её изменить, Then 403 `NOT_OWNER`, книга не изменилась. **Доп.:** reader → 403 `ROLE_REQUIRED`; `price = -1` → 400; обложка 3 MB → 400 |
| BE-04 | US-05A | BE-03 | `BookEdition`, `Segment` (4.1), `catalog/parsers.py::parse_segmented_text` (4.3), `POST /author/books/{id}/editions/` (multipart и JSON), `DELETE /author/books/{id}/editions/{lang}/`, вычисление `is_original` | Given я владелец черновика и у меня разрешённый текст на одном языке, When загружаю его и выбираю язык, Then издание привязано к черновику под этим языком; дубликат языка → 409 `DUPLICATE_LANGUAGE`. **Доп.:** файл без маркера → 400 `Line 1: ...`; повтор ключа в файле → 400; для published → 409 `BOOK_PUBLISHED` |
| BE-05 | US-05B | BE-04 | `catalog/services.py::check_mapping` (4.4), `GET /author/books/{id}/mapping-check/`, `POST /author/books/{id}/publish/`; подключить `can_publish` / `publish_blockers` | Given в черновике два издания, When публикую, Then публикация успешна только при совпадении segment IDs; иначе 422 `PUBLISH_BLOCKED` со списком несовпавших ID, книга остаётся `draft`. **Доп.:** одно издание → `NOT_ENOUGH_EDITIONS`; `rights_declared = false` → `RIGHTS_NOT_DECLARED` |
| BE-06 | US-03A | BE-05 | `GET /books/{id}/` (5.4): `editions`, `missing_languages` (`request_count = 0` до BE-16), `owned` / `is_mine` при наличии токена; чужой черновик → 404 | Given опубликованная книга с ценой и двумя изданиями, When открываю её страницу, Then вижу title, author, genre, price, cover и список языков; отсутствующий язык есть в `missing_languages` |
| BE-07 | O2 | BE-05 | Команда `python manage.py seed_demo [--reset] [--with-broken]` (спецификация ниже) | На чистой БД выполняется без ошибок; `GET /books/` → 2 книги; повторный запуск с `--reset` даёт то же состояние |

**Спецификация `seed_demo`** (`catalog/management/commands/seed_demo.py`):
- `--reset` удаляет всех пользователей с email на `@demo.local` и их книги, заказы, запросы; справочники не трогает.
- **Пользователи** (пароль `demo12345`): `reader1..3@demo.local` (reader; display_name Aru, Dana, Timur), `author1@demo.local` (author; pen_name «A. Nurlan»), `author2@demo.local` (author; pen_name «S. Bekova»).
- **Книга 1:** «Steppe Morning», author1, genre `fiction`, original `en`, price `2.99`, `sample_segments = 2`, `rights_declared = true`, `rights_note = "Original text written by the project team"`. Издания `en` («Steppe Morning») и `ru` («Утро в степи»); ключи `B1-S1`, `B1-S2`, `B1-S3`; в каждом сегменте 2–3 абзаца. Опубликована.
- **Книга 2:** «Аул под звёздами», author2, genre `fairy-tale`, original `ru`, price `1.50`, `sample_segments = 1`, `rights_note` такой же. Издания `ru` и `kk` («Жұлдыз астындағы ауыл»); ключи `B2-S1`, `B2-S2`, `B2-S3`; в казахском тексте должны быть буквы ә ғ қ ң ө ұ ү һ і. Опубликована.
- **Спрос:** reader2, reader3 и author2 запрашивают `kk` для Книги 1 — счётчик равен 3 (исходные данные US-10B).
- **`--with-broken`:** Книга 3 «Broken Mapping Test», author1, editions `en` (`B3-S1`, `B3-S2`, `B3-S3`) и `ru` (только `B3-S1`, `B3-S2`). Публикуется **в обход** `check_mapping` (напрямую `status = published`), только для проверки US-09 Sc.3. reader1 получает на неё Entitlement через success-заказ.
- Тексты лежат в `backend/fixtures/demo_texts/*.txt` в формате 4.3. Пиши их с нуля: никаких чужих произведений.

#### Frontend (Doni)

| ID | Story | Зависит от | Интеграция с | Что сделать | Критерии приёмки (GWT) — ручные кейсы 8.2 |
|---|---|---|---|---|---|
| FE-02 | US-01 | FE-01 | BE-01 | `register.html`, `login.html`, `pages/register.js`, `pages/login.js`, logout в шапке, `auth.requireAuth(role?)`, редирект по `?next=`, ошибки полей | **Sc.1:** Given нет аккаунта, When регистрируюсь и вхожу, Then вижу имя в шапке и могу выйти; после выхода «My library» ведёт на login. **Sc.2:** Given неверный пароль, When вхожу, Then сообщение над формой, `mb_token` не сохранён. **Sc.3:** Given email занят, When регистрируюсь, Then «This email is already registered», остаюсь на форме |
| FE-03 | US-04 | FE-02 | BE-03 | `author/index.html`, `author/profile.html`, шаг 1 `author/book-edit.html` (создание и редактирование), клиентская валидация, превью обложки, экран «Author account required» для reader | **Sc.1:** Given я автор, When заполняю все поля и подтверждаю права, Then книга в «My books» со статусом Draft. **Sc.2:** Given нет title или прав, When сохраняю, Then подсветка поля и сообщение; серверные 400 показываются у полей. **Sc.3:** Given чужая книга, When открываю `book-edit.html?id=<чужая>`, Then «You cannot edit this book» |
| FE-04 | US-05A | FE-03 | BE-04 | Шаг 2 «Editions»: список изданий, форма «Add edition» (select без уже добавленных языков, .txt ≤ 1 MB), «Delete» для draft, вывод ошибки файла с номером строки | Given свой черновик и разрешённый текст, When загружаю и выбираю язык, Then издание в списке с количеством сегментов; дубликат (мок `mockerr=DUPLICATE_LANGUAGE`) → «An edition in this language already exists» |
| FE-05 | US-05B | FE-04 | BE-05 | Шаг 3 «Check & publish»: «Check mapping» → таблица ✅ / ❌ с недостающими ключами; «Publish» активна при `can_publish`; обработка 422; бейджи статуса | Given в черновике два издания, When Publish, Then при совпадении — «Published», книга появляется в каталоге; при несовпадении — список несовпавших ID и бейдж «Still a draft» |
| FE-06 | US-03A | FE-02 | BE-06 | `book.html` + `pages/book.js`: метаданные, обложка или плейсхолдер, цена, блок языков, кнопки действий по состоянию, блок спроса (счётчик), состояния loading / error / 404 | Given опубликованная книга с ценой и двумя изданиями, When открываю страницу, Then вижу title, author, genre, price, cover и языки; отсутствующий язык помечен «Unavailable» |

**Проверка этапа 1** (на реальном API, `seed_demo --reset`):
```bash
cd ~/Desktop/multilingual-books/backend && source .venv/bin/activate && python manage.py test accounts catalog
```
- Все тесты зелёные.
- Кейсы TC-01…TC-13 (8.2) — ✅ в `docs/TEST-LOG.md`.

**Готово, когда** выполнен демо-сценарий этапа 1:
- [ ] Новый reader регистрируется, выходит и снова входит. Неверный пароль и повторный email дают понятные ошибки.
- [ ] Новый author создаёт профиль и книгу. Без прав или title книга не сохраняется. Чужую книгу изменить нельзя.
- [ ] Автор добавляет издания `en` и `ru`. Второй `en` отклоняется.
- [ ] Издание без одного ключа → Publish отклонён со списком ключей. После исправления книга опубликована.
- [ ] Читатель видит страницу книги: метаданные, цена, языки, `kk` — «Unavailable».

### Шаг 7.3. Этап 2 — фрагмент, каталог, покупка, библиотека (US-03B, US-02, US-06, US-07 · 13 SP)

**Цель этапа:** читатель находит книгу, читает бесплатный фрагмент, делает тестовую покупку и видит книгу в библиотеке.

#### Backend (Rassul)

| ID | Story | Зависит от | Что сделать | Критерии приёмки (GWT) — каждый покрыт тестом |
|---|---|---|---|---|
| BE-08 | US-03B | BE-06 | `GET /books/{id}/sample/?lang=` (5.4) | Given у опубликованной книги подготовлены сегменты фрагмента, When выбираю «Read sample», Then в ответе только первые `sample_segments` сегментов и `locked: true`; полного текста нет. **Доп.:** неизвестный `lang` → 404 `EDITION_NOT_FOUND` |
| BE-09 | US-02 | BE-06 | `GET /books/` (5.4): `q`, `language`, `genre`, пагинация, только published, без N+1 | Given у опубликованных книг есть названия, авторы, жанры и языки, When ищу по названию или автору и выбираю язык и жанр, Then показаны только подходящие; без совпадений → `results: []`. **Доп.:** черновики не видны; комбинация фильтров работает как AND |
| BE-10 | US-06 | BE-06 | `Order`, `Entitlement` (4.1), `POST /orders/`, `POST /orders/{id}/simulate/` (5.6) в `transaction.atomic()`, идемпотентность, `ORDER_FINAL`; реальное значение `owned` в `GET /books/{id}/` | **Sc.1:** Given я вошёл и не владею книгой, When симулятор подтверждает оплату, Then существует ровно один success-заказ и оба издания доступны. **Sc.2:** Given у меня нет прав, When симулятор возвращает failure или cancellation, Then права не созданы, полный текст закрыт. **Sc.3:** Given мой заказ уже success, When тот же результат приходит снова, Then по-прежнему одна Entitlement и нет второго success-заказа. **Доп.:** покупка купленной книги → 409 `ALREADY_OWNED`; чужой заказ → 404; success после failure → 409 `ORDER_FINAL` |
| BE-11 | US-07 | BE-10 | `GET /library/` (5.6) | Given у аккаунта есть успешная покупка, When открываю My library, Then купленная книга появляется один раз (`progress: null` до BE-13) |

#### Frontend (Doni)

| ID | Story | Зависит от | Интеграция с | Что сделать | Критерии приёмки (GWT) |
|---|---|---|---|---|---|
| FE-07 | US-03B | FE-06 | BE-08 | `sample.html` + `pages/sample.js`: переключатель языка, сегменты фрагмента, блок-замок с «Buy» | Given у опубликованной книги подготовлены сегменты фрагмента, When «Read sample», Then вижу только их и сообщение о закрытом остальном тексте; в DOM нет текста закрытых сегментов |
| FE-08 | US-02 | FE-02 | BE-09 | `index.html` + `pages/catalog.js`: поиск, фильтры, синхронизация с URL, сетка, пагинация, empty state, «Clear filters» | Given у опубликованных книг есть названия, авторы, жанры и языки, When ищу по названию или автору и выбираю язык и жанр, Then вижу только подходящие; без совпадений — «No books match your search» + рабочий «Clear filters»; после перезагрузки фильтры сохраняются |
| FE-09 | US-06 | FE-06 | BE-10 | Модалка оплаты на `book.html`: `POST /orders/`, затем `simulate` с одним из трёх исходов; блокировка двойного клика; обновление кнопок действий; обработка `ALREADY_OWNED` | **Sc.1:** Given не владею, When «Pay (success)», Then «Purchase complete — all editions unlocked» и «Open in reader», оба языка доступны. **Sc.2:** Given не владею, When failure или cancel, Then «You were not charged», кнопка «Buy» остаётся, в читалке «You don't own this book». **Sc.3:** When двойной клик по Pay, Then в библиотеке книга одна |
| FE-10 | US-07 | FE-09 | BE-11 | `library.html` + `pages/library.js`: карточки, «Continue · LANG · segment N» / «Start reading», empty state | Given у аккаунта есть успешная покупка, When открываю My library, Then книга появляется ровно один раз; у нового пользователя — empty state |

**Проверка этапа 2:**
```bash
python manage.py test catalog commerce
```
- Тесты зелёные.
- Кейсы TC-14…TC-23 — ✅.

**Готово, когда:**
- [ ] Поиск по названию и автору, фильтры по языку и жанру, пустой результат с «Clear filters» работают.
- [ ] «Read sample» показывает только сегменты фрагмента.
- [ ] Pay success → оба языка доступны. Failure и cancel → доступа нет. Двойной клик → одна покупка.
- [ ] Библиотека показывает купленную книгу ровно один раз.

### Шаг 7.4. Этап 3 — читалка, прогресс, переключение языка (US-08, US-09 · 10 SP)

**Цель этапа:** читатель продолжает с сохранённого места и переключает язык на том же сегменте.

#### Backend (Rassul)

| ID | Story | Зависит от | Что сделать | Критерии приёмки (GWT) — каждый покрыт тестом |
|---|---|---|---|---|
| BE-12 | US-08, US-09 | BE-10 | `GET /reader/{book_id}/content/?lang=` (5.7): доступ (Entitlement или автор), `BookOpenEvent` с троттлингом, ≤ 5 SQL-запросов (`assertNumQueries`) | Владелец → 200 со всеми сегментами по `order`; не владелец → 403 `NOT_OWNED`; нет языка → 404 `EDITION_NOT_FOUND`; автор своей книги → 200 без покупки |
| BE-13 | US-08 | BE-12 | `ReadingProgress`, `ReaderSettings` (4.1), `GET/PUT /reader/{book_id}/progress/`, `GET/PUT /reader/settings/` (5.7), реальный `progress` в `/library/` | Given я владею книгой с подготовленными сегментами, When меняю шрифт, размер или тему, читаю сегмент 2, закрываю и снова открываю, Then GET возвращает сегмент 2 и мои настройки. **Доп.:** несуществующий `segment_key` → 400; `font_size = 40` → 400; `/library/` содержит `progress` |
| BE-14 | US-09 | BE-12, BE-07 | `GET /reader/{book_id}/segments/{key}/?lang=` (5.7); проверить на `seed_demo --with-broken` | **Sc.1:** Given я читаю сегмент B1-S2 в английском издании, When выбираю русский, Then возвращается русский B1-S2. **Sc.3:** Given в тестовом издании нет текущего segment ID, When пытаюсь переключиться, Then 404 `SEGMENT_NOT_FOUND`, другой сегмент не возвращается. **Доп.:** время ответа content ≤ 300 ms, segment ≤ 100 ms (замер через `time curl` записать в `TEST-LOG.md`) |

#### Frontend (Doni)

| ID | Story | Зависит от | Интеграция с | Что сделать | Критерии приёмки (GWT) |
|---|---|---|---|---|---|
| FE-11 | US-08 | FE-10 | BE-12, BE-13 | `reader.html` + `pages/reader.js` + `css/reader.css`: рендер сегментов, якорь (6.3 п.1), панель настроек, CSS-переменные, сохранение и восстановление прогресса и настроек (6.4), ошибки `NOT_OWNED` и `EDITION_NOT_FOUND`; «Continue» в библиотеке ведёт на `reader.html?book=<id>` | Given я владею книгой с подготовленными сегментами, When меняю шрифт, размер или тему, читаю сегмент 2, закрываю и снова открываю, Then читалка подстраивается под экран (375 px и 1280 px) и восстанавливает сегмент 2 и мои настройки |
| FE-12 | US-09 | FE-11 | BE-14 | Переключение языка строго по 6.3: кэш и фоновая загрузка изданий, проверка ключа, `scrollIntoView` + подсветка, баннер ошибки сопоставления без изменения позиции, недоступные языки `disabled` + «Request translation», `replaceState`, лог `[switch]` | **Sc.1:** Given читаю B1-S2 на английском, When выбираю русский, Then открывается русский B1-S2 ≤ 2 с, настройки текста не меняются, покупка не запрашивается. **Sc.2:** Given у книги нет казахского издания, When смотрю на селектор, Then kk недоступен, предложен «Request translation», текущий текст на экране. **Sc.3:** Given в тестовом издании нет текущего segment ID, When переключаюсь на него, Then «Alignment error», позиция сохранена, другой сегмент не открыт |

**Проверка этапа 3:**
```bash
python manage.py seed_demo --reset --with-broken && python manage.py test reading
```
- Тесты зелёные.
- Кейсы TC-24…TC-30 — ✅.
- Таблица O3 (8.4) заполнена: 12/12.

**Готово, когда:**
- [ ] Шрифт, размер и тема меняются и сохраняются. После закрытия и открытия — тот же сегмент и те же настройки.
- [ ] 12 переключений O3 проходят: сегмент тот же, время ≤ 2000 ms по логам `[switch]`, повторная покупка не запрашивается.
- [ ] Недоступный `kk` показан как disabled с «Request translation».
- [ ] На Книге 3 (`--with-broken`) переключение `en → ru` на `B3-S3` даёт «Alignment error», позиция не меняется.
- [ ] «Continue» в библиотеке открывает сохранённое место.

### Шаг 7.5. Этап 4 — спрос на переводы (US-10A, US-10B · 3 SP)

**Цель этапа:** читатель запрашивает недостающий язык и видит счётчик спроса.

#### Backend (Rassul)

| ID | Story | Зависит от | Что сделать | Критерии приёмки (GWT) — каждый покрыт тестом |
|---|---|---|---|---|
| BE-15 | US-10A | BE-06 | `TranslationRequest` (4.1), `POST /books/{id}/translation-requests/` (5.8): 201 при новом запросе, 200 при повторе без дубликата | Given у книги нет казахского издания и я вошёл, When выбираю «Request Kazakh translation», Then для моего аккаунта сохранён один запрос и `requested_by_me: true`; повтор создаёт ноль новых записей (`created: false`). **Доп.:** язык уже есть → 400 `LANGUAGE_AVAILABLE`; гость → 401; черновик → 404 |
| BE-16 | US-10B | BE-15 | `GET /books/{id}/demand/` (5.8); реальные `request_count` и `requested_by_me` в `missing_languages` книги (`annotate(Count(...))`) | Given три аккаунта запросили kk для книги, When открываю страницу книги, Then рядом с kk показано 3; после нового запроса — 4 |

#### Frontend (Doni)

| ID | Story | Зависит от | Интеграция с | Что сделать | Критерии приёмки (GWT) |
|---|---|---|---|---|---|
| FE-13 | US-10A | FE-06, FE-12 | BE-15 | Кнопка «Request <Language> translation» на `book.html` и в селекторе читалки: гость → `login.html?next=`; после запроса — «Requested ✓» (disabled); обработка `created: false` и `LANGUAGE_AVAILABLE` | Given у книги нет казахского издания и я вошёл, When «Request Kazakh translation», Then кнопка «Requested ✓», повторный клик невозможен, после перезагрузки статус сохраняется |
| FE-14 | US-10B | FE-13 | BE-16 | Счётчик «N readers want this» у каждого недоступного языка (страница книги и селектор читалки), обновление через `GET /books/{id}/demand/` после запроса без перезагрузки страницы, `aria-live` | Given три аккаунта запросили kk, When открываю книгу, Then рядом с kk «3 readers want this»; после моего запроса — «4» без перезагрузки |

**Проверка этапа 4:**
```bash
python manage.py test demand
```
- Тесты зелёные.
- Кейсы TC-31…TC-33 — ✅.

**Готово, когда:**
- [ ] «Request Kazakh» → «Requested ✓». Повтор не меняет счётчик. Гость перенаправлен на login.
- [ ] Книга 1 после `seed_demo --reset` показывает 3. Запрос reader1 → 4 без перезагрузки.

### Шаг 7.6. Регрессия, качество и документация

| ID | Кто | Зависит от | Что сделать | Готово, когда |
|---|---|---|---|---|
| BE-17 | Rassul | BE-16 | Прогнать все тесты; дописать недостающие тесты по таблице 8.1; добавить E2E-тест `test_full_path_register_buy_read_switch_request` в `core/tests/`; в `TEST-LOG.md` — таблица «GWT-сценарий → имя теста» | `python manage.py test` — 0 падений; каждый GWT из раздела 7 сопоставлен с тестом |
| BE-18 | Rassul | BE-17, FE-16 (найденные дефекты) | Исправить все BE-дефекты из ручного прогона и интеграционного скрипта 8.4 | В `TEST-LOG.md` нет открытых BE-дефектов уровня blocker |
| BE-19 | Rassul | BE-17 | README: установка, запуск, демо-аккаунты, `seed_demo` с флагами, BACKLOG-LATER; `/api/docs/` (drf-spectacular) открывается; финальная сверка `docs/API-CONTRACT.md` с кодом | Второй исполнитель (или чистый клон) запускает backend только по README, без дополнительных вопросов |
| FE-15 | Doni | FE-14 | Проход по 8.3 (адаптивность и доступность); скриншоты каждого экрана в `docs/screenshots/` (`<screen>-375.png`, `<screen>-1280.png`) | Чек-лист 8.3 полностью ✅ |
| FE-16 | Doni | FE-15, BE-17 | Ручной прогон **всех** кейсов TC-01…TC-35 на реальном API, запись в `TEST-LOG.md`; исправить FE-дефекты; написать `docs/DEMO-SCRIPT.md` (сквозной путь 8.4) | Все TC ✅ или дефект с ID, исправленный и перепроверенный |
| BE-REV / FE-REV | оба | — | Перекрёстное ревью каждого PR (правило 1.7) | Ни один PR не смержен без ревью другого исполнителя (кроме режима одного исполнителя) |

**Готово, когда:** интеграционный скрипт 8.4 и пользовательский тест 8.5 пройдены, раздел 9 полностью ✅.

### Шаг 7.7. Release 2 (опционально) — статистика автора (US-11 · 3 SP)

Выполнять **только** после того, как раздел 9 полностью ✅.

| ID | Кто | Зависит от | Что сделать | Критерии приёмки (GWT) |
|---|---|---|---|---|
| BE-20 | Rassul | BE-10, BE-12 | `GET /author/books/{id}/stats/` (5.5): `successful_sales` = success-заказы, `openings` = `BookOpenEvent`, `by_language` | Given у книги 2 тестовые продажи и 3 открытия, When открываю её статистику, Then вижу 2 и 3; другой автор → 403 `NOT_OWNER` |
| FE-17 | Doni | FE-03 | `author/stats.html` + ссылка «Stats» в `author/index.html` | Видны 2 продажи и 3 открытия своей книги; чужая книга → «Not your book» |

### Сводка задач

| Роль | Обязательные задачи | Опционально (R2) |
|---|---|---|
| Rassul (BE) | 21: BE-00, BE-00a, BE-01…BE-19 + ревью FE | BE-20 |
| Doni (FE) | 17: FE-00…FE-16 + ревью BE | FE-17 |

---

## 8. Тестирование

### 8.1. Автотесты backend (Rassul)

- Инструмент: `rest_framework.test.APITestCase`. Запуск: `python manage.py test`.
- Расположение: `<app>/tests/test_<story>.py`.
- Имя теста повторяет сценарий: `test_us06_sc3_repeated_success_keeps_single_entitlement`.
- Фабрики в `core/testutils.py`:
  - `make_user(role="reader", email=None)`;
  - `make_book(author, editions=("en","ru"), keys=("B1-S1","B1-S2","B1-S3"), published=True, price="2.99")`;
  - `buy(user, book)` — создаёт success-заказ и Entitlement;
  - `auth(client, user)` — ставит токен клиенту.

| Story | Тесты (минимум) |
|---|---|
| US-01 | register_ok; login_ok_me_returns_account; logout_then_private_401; wrong_password_401_no_token; duplicate_email_409_single_account; author_registration_creates_profile |
| US-04 | create_draft_under_profile; missing_title_400; reader_gets_403_role_required; other_author_patch_403_unchanged; negative_price_400; cover_too_big_400 |
| US-05A | add_edition_ok; duplicate_language_409; bad_file_marker_400_with_line; parser_rejects_duplicate_keys; delete_edition_draft_only; add_edition_to_published_409 |
| US-05B | publish_ok_when_keys_match; mismatch_422_lists_unmatched_stays_draft; one_edition_422_not_enough; no_rights_422 |
| US-03A | detail_has_metadata_and_languages; missing_language_listed; foreign_draft_404; owner_sees_own_draft |
| US-03B | sample_returns_only_first_n; locked_flag_true; sample_unknown_lang_404 |
| US-02 | search_by_title; search_by_author; filter_language; filter_genre; combined_filters_and; zero_results_empty_list; drafts_hidden |
| US-06 | success_creates_one_order_and_entitlement; failure_no_entitlement_content_403; cancelled_no_entitlement; repeated_success_idempotent; conflicting_result_409_order_final; already_owned_409; foreign_order_404; pending_order_reused |
| US-07 | library_lists_once; library_includes_progress; library_empty_for_new_user |
| US-08 | progress_put_get_roundtrip; settings_put_get_roundtrip; invalid_segment_400; font_size_out_of_range_400; content_requires_entitlement_403; author_reads_own_book |
| US-09 | segment_lookup_same_key_other_lang; segment_missing_404_no_fallback; edition_missing_404; content_query_count_le_5 |
| US-10A | request_created_201; repeat_200_no_duplicate; available_language_400; guest_401; draft_book_404 |
| US-10B | count_three_then_four; requested_by_me_flag; demand_endpoint_matches_detail |
| E2E | full_path_register_buy_read_switch_request |
| R2 US-11 | stats_counts_sales_and_openings; stats_other_author_403 |

Требование: **0 падений** перед завершением каждого шага раздела 7.

### 8.2. Ручные тест-кейсы frontend (Doni)

Каждый результат записывается в `docs/TEST-LOG.md` в формате: `TC-ID | API: real/mock | результат ✅/❌ | дефект`.

| TC | Story | Шаги | Ожидаемо |
|---|---|---|---|
| TC-01 | US-01 | Регистрация reader → logout → login | Имя в шапке; после logout «My library» ведёт на login |
| TC-02 | US-01 | Login с неверным паролем | Ошибка над формой; `localStorage.mb_token` пуст |
| TC-03 | US-01 | Регистрация с существующим email | «already registered», остаюсь на форме |
| TC-04 | US-04 | author: New book со всеми полями и правами | Draft в «My books» |
| TC-05 | US-04 | Без title / без прав | Ошибка у поля, перехода нет |
| TC-06 | US-04 | `book-edit.html?id=<чужая>` | «You cannot edit this book» |
| TC-07 | US-04 | reader открывает `/author/` | «Author account required» |
| TC-08 | US-05A | Добавить `en` и `ru` | Два издания, количество сегментов верное |
| TC-09 | US-05A | Повторный `en` (через `?mock=1&mockerr=DUPLICATE_LANGUAGE`) | Сообщение о дубликате |
| TC-10 | US-05A | Файл без маркера | Ошибка с номером строки |
| TC-11 | US-05B | `ru` без `B1-S3` → Check → Publish | ❌ ru: B1-S3, «Still a draft» |
| TC-12 | US-05B | Исправить и Publish | «Published», книга в каталоге |
| TC-13 | US-03A | Открыть книгу | title, author, genre, price, cover, en/ru; kk «Unavailable» |
| TC-14 | US-03B | Read sample | Только сегменты фрагмента + замок; в DevTools Elements нет текста закрытых сегментов |
| TC-15 | US-02 | Поиск по части названия, затем по автору | Только совпадения |
| TC-16 | US-02 | language = kk + genre = fairy-tale | Только Книга 2 |
| TC-17 | US-02 | Запрос «zzzz» | «No books match» + рабочий «Clear filters» |
| TC-18 | US-02 | Перезагрузить страницу с фильтрами | Фильтры сохранены (URL) |
| TC-19 | US-06 | Buy → Pay (success) | «all editions unlocked», «Open in reader» |
| TC-20 | US-06 | Buy → Simulate failure; Buy → Cancel | «not charged», доступа нет |
| TC-21 | US-06 | Двойной клик по Pay | В библиотеке книга одна |
| TC-22 | US-07 | Открыть библиотеку | Книга один раз; «Start reading» |
| TC-23 | US-07 | Новый пользователь | Empty state + «Browse catalog» |
| TC-24 | US-08 | Size 22, dark, дочитать до сегмента 2, закрыть вкладку, открыть из библиотеки | Сегмент 2 вверху, size 22, dark |
| TC-25 | US-08 | Ширина 375 px | Нет горизонтального скролла, настройки доступны |
| TC-26 | US-08 | Открыть читалку чужой книги без покупки | «You don't own this book» + «Buy» |
| TC-27 | US-09 | На `B1-S2` en → Русский | ru B1-S2 вверху, подсветка, лог ≤ 2000 ms, настройки те же |
| TC-28 | US-09 | Книга без kk → селектор | kk disabled «Unavailable · N», «Request translation», текст на месте |
| TC-29 | US-09 | Книга 3 (`--with-broken`): на `B3-S3` en → ru | «Alignment error», язык и позиция прежние |
| TC-30 | US-09 | 12 переключений O3 (8.4) | 12/12 ✅ |
| TC-31 | US-10A | Гость → «Request translation» | Переход на login, после входа — возврат |
| TC-32 | US-10A | Запрос kk → перезагрузка | «Requested ✓» сохраняется |
| TC-33 | US-10B | Книга 1 после сидов: 3; запрос reader1 | 3 → 4 без перезагрузки |
| TC-34 | все | Удалить `mb_token` вручную или сделать logout в другой вкладке → открыть приватный экран | Переход на login с `next` |
| TC-35 | все | Остановить backend → открыть каталог | Error state + «Retry» |

### 8.3. Адаптивность и доступность (FE-15)

- [ ] 375 / 768 / 1280 px: нет горизонтального скролла; кнопки на мобильном ≥ 44×44 px.
- [ ] У всех полей есть `<label>`; ошибки связаны через `aria-describedby`.
- [ ] Логичный порядок Tab, видимый `:focus-visible`, модалка держит фокус, Esc её закрывает.
- [ ] Контраст текста ≥ 4.5:1 в light, sepia и dark (DevTools → Accessibility).
- [ ] `<article lang="..">` в читалке и фрагменте; казахские буквы ә ғ қ ң ө ұ ү һ і отображаются.
- [ ] Обложки: `alt="Cover of <title>"`; у плейсхолдера `alt=""`.
- [ ] Тосты и счётчик спроса — `aria-live="polite"`; ошибка сопоставления — `role="alert"`.

### 8.4. Интеграционный скрипт (оба)

Подготовка:
```bash
cd ~/Desktop/multilingual-books/backend && source .venv/bin/activate
python manage.py seed_demo --reset --with-broken
python manage.py runserver 8000
```
```bash
cd ~/Desktop/multilingual-books/frontend && python3 -m http.server 5500
```

**Таблица O3** (скопировать в `TEST-LOG.md`). Войти как `reader1@demo.local`, купить Книги 1 и 2, затем выполнить:

| # | Книга | Сегмент | Из → В | Тот же сегмент? | Время (лог `[switch]`), ms | ✅/❌ |
|---|---|---|---|---|---|---|
| 1 | 1 | B1-S1 | en → ru | | | |
| 2 | 1 | B1-S1 | ru → en | | | |
| 3 | 1 | B1-S2 | en → ru | | | |
| 4 | 1 | B1-S2 | ru → en | | | |
| 5 | 1 | B1-S3 | en → ru | | | |
| 6 | 1 | B1-S3 | ru → en | | | |
| 7 | 2 | B2-S1 | ru → kk | | | |
| 8 | 2 | B2-S1 | kk → ru | | | |
| 9 | 2 | B2-S2 | ru → kk | | | |
| 10 | 2 | B2-S2 | kk → ru | | | |
| 11 | 2 | B2-S3 | ru → kk | | | |
| 12 | 2 | B2-S3 | kk → ru | | | |

**Сквозной путь** (он же `docs/DEMO-SCRIPT.md`):
1. Новый пользователь регистрируется как reader.
2. Находит «Steppe Morning» через поиск и фильтр `ru`.
3. «Read sample» → видит замок.
4. «Buy» → «Simulate failure» → доступа нет. «Buy» → «Pay (success)» → «all editions unlocked».
5. My library → книга один раз → «Start reading».
6. Тема dark, размер 22, прокрутка до `B1-S2` → закрыть вкладку → открыть из библиотеки → место и настройки восстановлены.
7. Переключение `en → ru` на `B1-S2` → тот же сегмент, лог ≤ 2000 ms.
8. Недоступный `kk` → «Request translation» → «Requested ✓», счётчик 3 → 4.
9. (R2) `author1` → Stats → продаж стало на одну больше.

### 8.5. Пользовательский тест O4

- Участники: 4 человека, которые не участвовали в разработке. Проводятся по одному, **без подсказок**, лимит 5 минут.
- Задание на карточке: «Find a book in Russian, buy it with the test payment, open it from your library, switch to English, and request a Kazakh translation.»
- Перед каждым участником: `seed_demo --reset` и новый аккаунт для участника.
- Записать в `TEST-LOG.md`: успех (да / нет), время, где возникла заминка.
- **Критерий:** ≥ 3 из 4 успешно за ≤ 5 минут.
- Если критерий не выполнен: исправь UX (тексты кнопок, подсказки, заметность действий) и повтори тест с новым участником.

---

## 9. Финальная приёмка

### 9.1. Типичные ошибки — проверь, что их нет

| Риск | Как предотвращён | Как проверить |
|---|---|---|
| Сопоставление изданий ломается | явные ключи `##SEG`, `mapping-check` до публикации, Книга 3 для отрицательного теста | тесты US-05B, US-09; TC-11, TC-29 |
| Доступ к полному тексту без покупки | проверка Entitlement в content и segments; sample отдаёт только N сегментов | тесты US-03B, US-06 Sc.2, US-08; TC-14, TC-26 |
| Расхождение frontend и backend | контракт v1.0, моки = примеры, процедура 1.2 | все FE-кейсы на `USE_MOCKS = false` |
| Переключение медленнее 2 с | фоновая загрузка изданий, ≤ 5 SQL-запросов | таблица O3 |
| Двойная покупка или двойной запрос | UniqueConstraint + идемпотентные ответы + блокировка кнопок | тесты US-06 Sc.3, US-10A; TC-21, TC-32 |
| Fallback на начало главы | запрещён 6.3 п.2.5 и 5.7 | TC-29 |
| Права на тексты | все демо-тексты написаны с нуля, `rights_note` | ревью `fixtures/demo_texts/` |
| Секреты и мусор в git | `.gitignore` из BE-00 | `git ls-files \| grep -E "db.sqlite3\|\.env$\|media/\|\.venv"` — пусто |
| Расползание объёма | раздел 2.3 + BACKLOG-LATER | ревью PR |

### 9.2. Definition of Done — по каждой из 13 историй

| Story | BE тесты ✅ | FE кейсы ✅ (реальный API) | 401/403/4xx в UI | TEST-LOG | Нет blocker-дефектов | В `main` |
|---|---|---|---|---|---|---|
| US-01 | ☐ | ☐ TC-01…03, 34 | ☐ | ☐ | ☐ | ☐ |
| US-04 | ☐ | ☐ TC-04…07 | ☐ | ☐ | ☐ | ☐ |
| US-05A | ☐ | ☐ TC-08…10 | ☐ | ☐ | ☐ | ☐ |
| US-05B | ☐ | ☐ TC-11…12 | ☐ | ☐ | ☐ | ☐ |
| US-03A | ☐ | ☐ TC-13 | ☐ | ☐ | ☐ | ☐ |
| US-03B | ☐ | ☐ TC-14 | ☐ | ☐ | ☐ | ☐ |
| US-02 | ☐ | ☐ TC-15…18, 35 | ☐ | ☐ | ☐ | ☐ |
| US-06 | ☐ | ☐ TC-19…21 | ☐ | ☐ | ☐ | ☐ |
| US-07 | ☐ | ☐ TC-22…23 | ☐ | ☐ | ☐ | ☐ |
| US-08 | ☐ | ☐ TC-24…26 | ☐ | ☐ | ☐ | ☐ |
| US-09 | ☐ | ☐ TC-27…30 | ☐ | ☐ | ☐ | ☐ |
| US-10A | ☐ | ☐ TC-31…32 | ☐ | ☐ | ☐ | ☐ |
| US-10B | ☐ | ☐ TC-33 | ☐ | ☐ | ☐ | ☐ |

### 9.3. Финальный чек-лист — задача завершена, когда всё ✅

**Продукт**
- [ ] Все 13 Must-историй Release 1 (40 SP) — Done по 9.2 (O1).
- [ ] `seed_demo` создаёт 2 опубликованные книги × 2 языка × 3 сегмента с общими ID; у каждой есть `rights_note` (O2).
- [ ] Таблица O3: 12/12, сегмент сохраняется, ≤ 2000 ms (O3).
- [ ] Пользовательский тест: ≥ 3 из 4 за ≤ 5 минут (O4).
- [ ] Затраты USD 0: только бесплатные инструменты, нет платных API и хостинга (O5).
- [ ] Неудачная оплата не даёт доступа; повторный запрос перевода не увеличивает счётчик (Evaluation Methods из TSIS 5).

**Код и документация**
- [ ] `python manage.py test` — 0 падений; вывод сохранён в `docs/TEST-LOG.md`.
- [ ] Каждый GWT-сценарий раздела 7 сопоставлен с тестом (BE) или кейсом (FE).
- [ ] README позволяет запустить проект с нуля без дополнительных вопросов (проверено вторым исполнителем или на чистом клоне).
- [ ] `docs/API-CONTRACT.md` соответствует коду.
- [ ] `docs/DEMO-SCRIPT.md` и `docs/screenshots/` (375 и 1280 px для каждого экрана) на месте.
- [ ] В git нет `db.sqlite3`, `.env`, `media/`, `.venv/`.
- [ ] Финальный коммит в `main` помечен тегом `v1.0-mvp`:
  ```bash
  cd ~/Desktop/multilingual-books && git tag v1.0-mvp
  ```

**Демо**
- [ ] Сквозной путь 8.4 проходит без ошибок за ≤ 5 минут.
- [ ] Полный стек поднимается на втором ноутбуке по README (резерв).
- [ ] Каждый готов объяснить свою часть:
  - **Rassul** — модель данных, формат `##SEG` и `check_mapping`, симулятор оплаты и идемпотентность, права доступа, сиды и тесты;
  - **Doni** — структура экранов, UX читалки, переключение языка на том же сегменте (6.3), состояния экранов, адаптивность и доступность.

**Release 2 (только после всех пунктов выше)**
- [ ] BE-20 и FE-17 (US-11) — Done; тесты R2 зелёные.

---

*Конец документа. Изменения контракта — только по правилу 1.2; изменения рамок — только записанным решением исполнителей с обновлением раздела 2.*
