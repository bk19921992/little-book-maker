# Printing and launch checks

## Available without a merchant account

The PDF includes its front and back cover, eight illustrated spreads, a bookplate, dedication, two activities, a reading diary and a certificate. All 24 pages are 210 mm square, in reading order. Keep the size at 100% for a print shop. For home use select fit, centred, on A4 paper. Confirm duplex orientation with two sheets first. The illustrated plates are inset, with at least 20 mm of safe space along the binding. No separate bleed or full-wrap cover is supplied. Verify these specifications with the selected printer before selling copies.

## Optional hosted hardback checkout

Peecho's [private product listing](https://www.peecho.com/mio-dashboard/docs/api/publications/createAProductListingpublication) handles payment and shipping. The site does not collect card information or order using merchant credits. The free editor, bookshelf, downloads and home printing do not depend on a checkout. No Stripe account is needed for this model.

1. Confirm that the merchant offers a UK, single-copy, 210 × 210 mm colour hardcover that accepts a 24-page single PDF with the covers included. Confirm the cover treatment, complete proof, margin, VAT, shipping, support contact and returns terms in the merchant dashboard. Configure retail pricing there. Review the privacy notice with the seller's business identity and support details before enabling sales.
2. Connect a dedicated private Vercel Blob store with a server-only BLOB_READ_WRITE_TOKEN. Do not use public storage. Limit POST requests to /api/checkout in the Vercel firewall before enabling public checkout. No secret belongs in any VITE_ variable.
3. On an isolated deployment set PRINT_MODE=sandbox, CHECKOUT_ORIGIN to the exact HTTPS origin without a trailing slash, PEECHO_TEST_API_KEY and PEECHO_TEST_OFFERING_ID. Never use a live credential in sandbox. Use a fictional book to check private file retrieval, paper size, all pages, page order, delivery quote, cancellation, and a no-charge test transaction. Review provider retention, expiry, refunds and support. Do not submit a live order for this check.
4. Only after the merchant approves the product, price and fulfilment, set PEECHO_API_KEY, PEECHO_OFFERING_ID, CHECKOUT_ORIGIN, PRINT_MODE=live and PRINT_LIVE_APPROVED=yes in production and redeploy. The live path rejects preview environments. A GET to /api/checkout returns availability only. Without these settings the POST handler refuses orders. Remove PRINT_MODE and redeploy to stop checkout.
5. After testing and owner purchase, connect the custom domain last. Set CHECKOUT_ORIGIN to the final origin, update the social card URL, confirm TLS and repeat mobile and desktop checks. Do not reassign any existing Make domain.

A checkout requires a PDF proof and adult consent. The server builds a fresh PDF from limited inputs and saves it in private storage with a one-day lifetime. The signed printer download lasts two hours and the private checkout lasts one hour. The service rejects an unprotected publication link. Never include request bodies, book contents, access tokens or signed links in logs.

## Verification

Run the browser suite at the deployed address with BASE set to the production origin. The automated checkout tests use stubbed responses and no credentials or paid orders. They do not validate merchant configuration or paper quality.
