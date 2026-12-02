# Release 1 demo

Allow about five minutes for the reader journey. The author flow and the alignment-error check can be shown separately. Use a fictional email for each new account. All payments use a simulator.

## Start the demo

Choose one mode before signing in. Accounts and purchases made in one mode belong to that mode.

| Mode | How to start | Data |
| --- | --- | --- |
| Django API | Follow [Setup and Run](../README.md). After migrations, run `python manage.py seed_demo --with-broken` from the backend environment and start Django on port 8000. Start the frontend on port 5500. Open [live mode](http://127.0.0.1:5500/?demo=0). | SQLite. The extra **Broken Mapping Test** book is available to the seeded reader for the alignment check below. |
| Browser demo | From the repository root run `node scripts/serve-frontend.mjs`, or double-click `start-frontend.cmd` on Windows. Open [browser demo](http://127.0.0.1:5500/?demo=1) in a fresh browser profile. | The header says **Local demo**. The browser stores its own two books, accounts, purchases and progress. |

Use a **new reader** to show an empty library and a first purchase. For a faster demonstration, use `reader1@demo.local` with password `demo12345`. The seeded author is `author1@demo.local` with the same password. A fresh browser profile starts clean only in browser-demo mode. For a repeatable Django run, start with a fresh local demo database. On a disposable demo database, `python manage.py seed_demo --reset --with-broken` deletes and recreates the seeded accounts and books.

## Reader journey

1. **Create an account (US-01).** Select **Sign up**, enter a display name, a new email and a password of at least eight characters. Choose **Reader** and submit. The catalog opens with your name in the header.
2. **Find a book (US-02).** Search for `steppe` and choose **Русский** under **Language**. **Steppe Morning** remains in the results. Reload to show that the URL retains the filters. To demonstrate an empty result, search for `zzzz`, then use **Clear filters**.
3. **Inspect the book and its sample (US-03A, US-03B).** Open **Steppe Morning**. Show the price, **English** marked **Original**, the Russian edition and **Қазақша** marked **Unavailable**. Choose **Read sample**. Two passages are visible before the lock. Set **Edition language** to **Русский** to see the Russian sample.
4. **Buy all editions once (US-06).** Select **Buy** at the end of the sample. In **Test payment — no real money**, choose **Simulate failure**. The dialog closes and the book page shows the failure message. The book stays available to buy. Choose **Buy for $2.99**, then **Pay (success)**. The confirmation says that both editions are unlocked. **Cancel** can also be demonstrated before a successful purchase.
5. **Open the library (US-07).** Follow **Go to library**. The purchased book appears once. Select **Start reading**.
6. **Save and resume (US-08).** In **Aa** select **Dark** and set the text size to **22**. Go to the second passage using the next-segment arrow or by scrolling until the footer shows **Segment 2 / 3**. Close the tab, reopen the same site in the same browser profile and choose **My library → Continue · EN · segment 2**. The reader restores the second English passage, dark theme and size 22.
7. **Switch languages in place (US-09).** Choose **Русский** in the edition selector. **Alt+L** focuses the selector. The same passage is highlighted in Russian. The URL keeps `#seg=B1-S2` and the reading settings remain in effect. In the browser console, point out `[switch] en ru B1-S2 …ms`. The performance target is 2,000 ms per switch.
8. **Request a missing edition (US-10A, US-10B).** In the reader, open **Request translation** (or **Translations** in the narrow layout). In the **Қазақша** row select **Request translation**. On fresh seeded data the public count rises from **3** to **4** and the button changes to **Requested ✓**. Reload or revisit the book page to show that the same reader cannot add a second request.

## Author journey (US-04, US-05A, US-05B)

1. Log out. Create an **Author** account or use the seeded author. Open **Author → Author profile**, set the pen name and save. From **My books**, choose **New book**.
2. Enter a title such as *The Last Tram*, a description, genre, price and **English** as the original language. Select two sample segments, confirm publication rights for the example text and choose **Save draft**.
3. In **Editions**, download the [English example](../frontend/demo-texts/last-tram-en.txt) and the [Russian example](../frontend/demo-texts/last-tram-ru.txt). The UTF-8 files contain matching passage IDs `S1`, `S2` and `S3`. Keep the complete Russian file and make a temporary copy with the final `##SEG S3` line and its passage removed.
4. Use **Add edition** to upload the full English file and the shortened Russian copy under their respective languages. Select **Check mapping**. The Russian row identifies the missing `S3` and **Publish** stays disabled.
5. Delete the shortened Russian edition and confirm **Delete edition**. Add the full Russian file, check mapping again, then choose **Publish**. Find the published title in **Catalog** and open its public sample to verify the uploaded text.

## Optional alignment-error check (US-09, Django)

With Django seeded using `--with-broken`, log in as `reader1@demo.local`. Open **My library → Broken Mapping Test** using its reading button. In the English edition, advance to the last passage, `B3-S3`, and select **Русский**. The reader reports that the Russian edition is missing this passage. The English text and reading position stay on `B3-S3`. No lookup by a fixed numeric book ID is needed.

## Evidence

The [test log](TEST-LOG.md) identifies the backend revision, recorded checks and open acceptance items. The [screen captures](screenshots/) show the Release 1 screens at 375 and 1280 px. The full O3 check records twelve switches across the two aligned books. The timed four-person usability exercise is a separate acceptance check.
