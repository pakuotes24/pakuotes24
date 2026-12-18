# Pakuotes24 apskaita

A stock, sales and profit tracker for Pakuotes24. It's a static web app (HTML, CSS and plain JavaScript) with no build step and no libraries. It works offline. Sync between your phone and tablet is optional and runs through a free Supabase project.

## Files

| File | What it is |
|---|---|
| `index.html`, `styles.css` | The page and its look. Colors are at the top of `styles.css` (`--accent` etc.). |
| `js/app.js` | Screens, forms, profit and stock calculations, CSV export. |
| `js/store.js` | Local database (IndexedDB) and Supabase sync. |
| `sw.js`, `manifest.webmanifest`, `icons/` | Make it installable and work offline. |
| `supabase.sql` | One-time database setup for sync. |

## Running it

The app has to be served over **https** for "Add to Home Screen" and offline mode to work. Any static host works. Two free options:

**GitHub Pages** (best if you'll keep updating it)
1. Put this folder in a GitHub repository.
2. Go to Settings → Pages → "Deploy from a branch", pick `main` and `/ (root)`.
3. After a minute it's live at `https://<your-name>.github.io/<repo>/`.

**Netlify Drop** (no account needed to try)
1. On a computer, open app.netlify.com/drop.
2. Drag the `pakuotes24` folder onto the page.
3. Make a free account to keep the site permanently.

To try it on a computer without hosting it, run this in the folder and open http://localhost:8080:

```
python3 -m http.server 8080
```

### Add to home screen
- **iPhone / iPad:** open the address in Safari → Share → "Add to Home Screen".
- **Android:** open in Chrome → ⋮ menu → "Install app" / "Add to Home screen".

## First steps in the app
1. **Prekės** → tap each size → fill in pack prices (20/50/100) and current stock (**Likutis**). The four sizes come pre-filled with your costs. Edit or delete them, or add new ones.
2. **Parduoti** (orange +) → pick size → pick pack → **Išsaugoti**. The last size and channel you used are pre-selected, so a usual sale is 3 taps. To sell a custom amount, use **Kita** or type quantity, price per piece or the total. The other fields fill in automatically.
3. **Prekės → Pirkimai** to record supplier deliveries. Stock goes up, and the product's cost becomes the weighted average of old and new stock.

How the numbers work:
- Profit per sale = (price per piece − cost per piece) × quantity. Shipping isn't included.
- Each sale keeps the cost it had on the day it was saved. A later purchase at a different price doesn't change old profits.
- Stock isn't stored as a number. It's calculated from stock corrections + purchases − sales, so two devices can never overwrite each other's sales.

## Syncing phone and tablet (Supabase, free)

Do this once, on a computer if possible (about 10 minutes):

1. Create a free account at supabase.com → **New project**. Pick region *EU (Frankfurt)*, choose any database password and save it.
2. Open **SQL Editor** → **New query**, paste all of `supabase.sql`, press **Run**.
   If it fails with *"Expected: an object type after CREATE, found: function"*, run only parts 1 and 3 of the file. Then create the function and trigger in the dashboard:
   - **Database → Functions → Create a new function**: name `records_touch`, schema `public`, return type `trigger`, language `plpgsql`, no arguments, definition = the `begin … end;` block from part 2.
   - **Database → Triggers → Create a new trigger**: name `records_touch`, table `records`, events *Insert* and *Update*, type *Before*, orientation *Row*, function `records_touch`.
3. Open **Authentication → Users → Add user → Create new user**. Enter your email and a password, and tick "Auto confirm user".
4. Open **Authentication → Sign In / Providers** and turn **off** "Allow new users to sign up", so nobody else can create an account.
5. Open **Project Settings → API** (or **Data API / API Keys**) and copy:
   - the **Project URL** (`https://xxxx.supabase.co`)
   - the **anon / publishable** key (never the `service_role` / secret key)
6. In the app, on each device: **Daugiau → Sinchronizavimas**. Paste the URL and key, enter your email and password, then tap **Prisijungti**.

After that, every change is sent within a couple of seconds. Changes made offline are sent when the connection returns. The other device picks them up when you open the app, and every 30 seconds while it's open. The dot at the top right shows the status: green means synced, red means there's a problem (tap it).

The free Supabase plan pauses a project after a week with no activity. If you use the app most days, that won't happen. If it does pause, open supabase.com and click "Restore".

## Backups

- **Daugiau → Eksportas ir kopija → Atsisiųsti kopiją (.json)** downloads everything, including invoice photos. Save it to Google Drive / iCloud / email it to yourself. **Atkurti iš kopijos** restores it on any device. It merges and never overwrites newer data.
- **CSV / Excel** buttons export sales, purchases, products with stock, and customers. The files use `;` and decimal commas, so they open correctly in Excel set to Lithuanian.
- If sync is off and you haven't backed up for 7 days, the dashboard shows a reminder.
- With sync on, Supabase already holds a copy. A monthly .json backup is still a good idea.

Without sync, data lives in the browser's storage on that device. Clearing Safari/Chrome website data deletes it, so keep backups.

## Updating the app

After changing any file, raise the version in `sw.js` (`p24-v1` → `p24-v2`). Installed copies load the new version on the next launch after that.

## Data model (for phase 2)

Everything is stored as records `{ id, kind, createdAt, updatedAt, deleted, ...fields }` in one table, so new record types need no database changes.

| kind | Fields |
|---|---|
| `product` | size, sku, cost, prices {20, 50, 100}, active, order |
| `sale` | date, productId, qty, price (per piece), cost (per piece, frozen), channel, buyer, pack, note |
| `purchase` | date, supplier, productId, qty, total, unitCost, fileId, note |
| `adjust` | date, productId, delta, note (stock corrections) |
| `file` | name, mime, dataUrl (invoice photos, compressed to ≤1600 px) |
| `settings` | lowStock |

Planned: `customer` (name, channel, contact; sales will link via `customerId`, and today the Klientai screen groups sales by buyer name), `lead` (name, contact, status: nauja / išsiųsta kaina / laukia / pirko, notes), `expense` (type, amount, date → net profit), `invoice` (number, date, buyer, lines, linked saleIds; individual activity, no VAT). The yearly income tracker can be built from `sale` and `expense` without new data.
