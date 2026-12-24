# Thimblemoon

Personalised illustrated stories for adults to make with children. A standalone application with its own Vercel project. There is no connection to Make accounts, analytics, checkout or records. Reading and saving a book, making the PDF and printing locally all work without a network service once the assets are loaded.

## Local development

Use Node 24 and npm. Run `npm ci`, `npm run dev`, `npm test` and `npm run build`. Serve with `npm run preview -- --host 127.0.0.1 --port 4176` for `npm run check:browser`. The browser suite needs Chromium and Poppler (`pdfinfo`, `pdftotext`). Override CHROME for other browser paths or BASE for a deployed origin. Vite preview serves static files. Use Vercel for the optional serverless print checkout.

## Production

Deploy only the thimblemoon branch of this repository to the separate thimblemoon Vercel project. Never merge this standalone root into the Make application. No external accounts are needed to make PDFs. Books are saved only in the current browser when the adult selects Save. No details are sent to the server to create a free PDF.

The printer path is gated. See PRINTING.md for activation and verification. Never commit credentials. Keep the custom domain separate until release verification and the owner's purchase are complete.

Fonts are DM Sans and Fraunces under the included SIL Open Font Licenses. Illustrations were created for this edition with AI assistance.
