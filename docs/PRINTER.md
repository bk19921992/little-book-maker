# Peecho connection checks

These checks only read the active catalogue and estimate the cost of a single
210 × 210 mm hardback delivered in the UK. They cannot submit, pay for or
ship a book. Never enter merchant credentials into Make, source files, chat,
command arguments or browser storage.

## Check the configured merchant

1. In a browser already signed into Make as an authorised owner, open
   [Printer check](https://make.thechildrenslibrary.uk/printer-check).
   The server validates the session and membership of `OWNER_USER_IDS` on
   every call. A regular account cannot retrieve prices.
2. Select **Check catalogue**. Verify the environment label. The server selects
   `PEECHO_API_KEY` for live or `PEECHO_TEST_API_KEY` for test based on
   `PEECHO_API_BASE`. Only the two documented HTTPS
   origins are accepted, `https://www.peecho.com` and
   `https://test.www.peecho.com`. An omitted base retains the existing live default.
   A separate staging installation must pair the test origin with its own test
   merchant. Do not change production settings for a drill.
3. Choose the active hardcover product ID confirmed in Peecho Settings →
   Products. Enter the full PDF page count with covers. **Check quote**
   displays the rounded count, product, shipping, discount, VAT and total in
   GBP. Record the UTC time, environment, offering ID, pages and delivered
   cost. Only a fresh **Live catalogue** result is evidence for costing.
   The wholesale estimate does not set a retail price.
4. If access fails, check the owner session, server configuration and
   function version. If there are no eligible products, confirm the merchant
   has a one-copy hardcover available in GB. Do not substitute a sample ID,
   softcover or another trim. Never share raw provider errors or request URLs.

The operator page calls only the existing `peecho-quote` function for this
data. Deploy its matching version with the page. Older versions omit binding
and country information, so the check rejects their estimates.

## Isolated test account

Peecho documents [separate test and production merchants](https://www.peecho.com/mio-dashboard/docs/environments).
On a private Node 22.18+ runner, inject only the test merchant API key as
`PEECHO_TEST_API_KEY` from a secure environment. This command cannot fall
back to the live key. It never needs a payment secret, PDF or address.

- Run `npm run printer:sandbox` to list eligible test IDs and page ranges.
- Run `npm run printer:sandbox -- <offering-id> <pdf-page-count>` using a
  returned ID. The script rechecks the catalogue and prints the matched
  sandbox quote in pence. A missing key stops the check before networking.
- Run `npm test` for offline contract checks that require no merchant.

Both checks require the [book catalogue](https://www.peecho.com/mio-dashboard/docs/api/offerings/listProductsAndOfferings)
group `BO.HC`, fixed 210 × 210 mm dimensions and a one-copy minimum or less.
They use Make's current defaults of at least
24 total pages, rounded up to four within provider limits. The quote API
accepts no trim size, so dynamic products are excluded.
Verify the actual PDF and any different server page settings before relying on cost.
The [quote](https://www.peecho.com/mio-dashboard/docs/api/offerings/quote)
must match GB, GBP, product, pages and quantity one. Shipping and VAT are
already in the matched total. The summary may aggregate other tiers.

## Before any order test

Leave print ordering off. The remaining work includes reviewing the existing
v5 checkout patch, wiring refund and dispute handling, enforcing binding on
the order path, checking artwork at a minimum of 150 effective DPI, and a
separately authorised end-to-end no-charge drill in isolated test systems.
Verify the file profile and reconcile provider status before any retry.
A fresh live UK quote and a retail decision are still required. A catalogue
or quote check never counts as a sale or an order drill.
