# API Contract v1.0

> Источник: `docs/MASTER-PLAN.md`, раздел 5. Изменения — только по правилу 1.2 плана (версия v1.x + моки в том же коммите).

Обозначения: `🔓` — без аутентификации, `🔑` — нужен токен, `✍️` — токен и `role = author`. Префикс всех путей — `/api/v1`. Поля `*_at` в примерах — строки ISO 8601 UTC (`<iso>`).

## 5.1. Коды ошибок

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

## 5.2. Справочники

**GET `/languages/`** 🔓 → 200
```json
[{"code":"en","name":"English"},{"code":"ru","name":"Русский"},{"code":"kk","name":"Қазақша"}]
```

**GET `/genres/`** 🔓 → 200
```json
[{"slug":"essay","name":"Essay"},{"slug":"fairy-tale","name":"Fairy tale"},{"slug":"fiction","name":"Fiction"},
 {"slug":"non-fiction","name":"Non-fiction"},{"slug":"poetry","name":"Poetry"}]
```

## 5.3. Аутентификация — US-01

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

## 5.4. Каталог и страница книги — US-02, US-03A, US-03B, US-10B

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

## 5.5. Кабинет автора — US-04, US-05A, US-05B (все ✍️; reader → 403 `ROLE_REQUIRED`)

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

## 5.6. Покупка и библиотека — US-06, US-07 (все 🔑)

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

## 5.7. Читалка — US-08, US-09 (все 🔑; доступ — Entitlement **или** автор книги)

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

## 5.8. Спрос на переводы — US-10A, US-10B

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

## 5.9. Сводка эндпоинтов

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

## Local additions to the original release

The following routes require authentication and use the existing `/api/v1` prefix.

| Method | Path | Behaviour |
|---|---|---|
| GET, PATCH | `/auth/me/` | Returns a user including `avatar` and `preferred_language`. PATCH accepts either field and `display_name`. Email and role are read-only. |
| POST | `/auth/password/` | Accepts `current_password` and `new_password`. Returns the user and a replacement token. The old token expires immediately. |
| GET | `/wishlist/` | Lists the signed-in user's saved published books in catalog card format, newest addition first. |
| PUT, DELETE | `/wishlist/{book_id}/` | Adds or removes the book. A successful request returns 204, including repeat requests. Buying a saved title preserves the entry. |
| GET | `/library/` | Adds `segment_count` for the saved edition or the original, plus `progress.segment_order` when a position exists. The progress object remains null for a new purchase. |

## Implementation notes (BE-19 reconciliation with the code)

The code matches the contract above. Behaviour the contract leaves open, as implemented:

- `GET /books/?q=` longer than 100 characters → 400 `VALIDATION_ERROR` (`details.q`).
- `POST /orders/` by the book's own author → 409 `ALREADY_OWNED` (authors already read their books without buying).
- `POST /orders/{id}/simulate/` with any `result` other than `success` / `failure` / `cancelled` → 400 `VALIDATION_ERROR`.
- `GET /reader/{id}/progress/` with no saved progress → 200 with the literal body `null`.
- `BookOpenEvent` is not recorded when the author opens their own book (so US-11 counts readers only).
- `POST /books/{id}/translation-requests/` with an unknown language code → 400 `VALIDATION_ERROR` (`details.language`).
- A stale token on a public `GET` makes DRF answer 401 `AUTH_REQUIRED`; the frontend then drops the token and retries
  the request anonymously once (only private screens redirect to `login.html?next=`).
- OpenAPI: `/api/schema/` and Swagger UI at `/api/docs/` (request bodies from the serializers; responses as above).
