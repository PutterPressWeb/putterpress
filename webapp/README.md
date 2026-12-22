# Putter Press web application

Next.js App Router application for the company-owned Putter Press website. This is a migration of the existing website, not a redesign. It preserves the masthead, artwork, commercial content, publications, editor profile, footer and opt-in analytics.

The static GitHub Pages site remains at the repository root. The new app lives in `webapp/`; do not change Pages, DNS or the old root files until the new deployment has been tested. The migration branch can remain separate until launch.

## Local development

Use Node.js 22 or later (Vercel's supported LTS release), npm and the checked-in lockfile:

```sh
cd webapp
npm ci
npm test
npm run dev
# production smoke test
npm run build
npm start
```

Open http://localhost:3000. No external accounts or keys are necessary to build or preview the site. The form remains disabled with a telephone alternative until its real services are connected and explicitly enabled.

## Structure

- `app/page.jsx`, `app/globals.css`: published website content and responsive styles.
- `components/`: mobile navigation, contact form and analytics consent.
- `public/assets/`: existing artwork extracted from the original embedded images.
- `app/api/contact/route.js`, `lib/contact-service.js`: server-only validation and email routing.
- `db/setup.sql`: proposed database bootstrap script (not yet executed).
- `tests/`: offline contact validation and service tests with mock providers.

## Company account setup and release

1. Create a Putter Press-owned Vercel Pro team using company billing, with at least two company-authorised owners. Import `PutterPressWeb/putterpress`, choose Next.js, set **Root Directory to `webapp`**. Deploy the migration branch as a preview. Do not select or deploy an existing personal or Business Owners Direct project.
2. Create the company-owned Supabase organisation and project in a suitable UK/EU region. Review `db/setup.sql`, then execute it in the new project's SQL Editor. Enable Data API for `public`. Run security/performance advisors; verify anonymous and ordinary authenticated roles cannot read the destination/rate tables or execute the quota function. Verify the backend role can read the routing rows and call the function.
3. In the Supabase table editor, set each `contact_destinations.recipient` privately. Only mark rows `active=true` after the corresponding address or shared mailbox is confirmed to receive external mail. Enter actual addresses in the database, never in the code or public HTML. Suggested mapping: both campaign and advertising to advertising; editorial to editorial; accounts to accounts; agree the destination for partnerships and general with the company. Use a Microsoft 365 mail alias for alternate spellings rather than a separate form route.
4. In Resend, verify a dedicated sending subdomain (e.g. `mail.putterpress.com`). Add only the DNS records required for that subdomain; **do not remove or overwrite Microsoft 365 MX, SPF, DKIM or verification records**. Create a restricted sending API key for that domain. Set the sender to a verified company address on the subdomain, and test that departmental shared mailboxes accept external messages. Reply-To is the visitor so mailbox replies go to the right person.
5. Create Cloudflare Turnstile managed widgets (separate preview vs production credentials), list allowed hostnames and use the exact site key and secret. The backend checks both hostname and action. Configure the exact hostnames in `CONTACT_ALLOWED_HOSTS`, comma-separated without schemes/paths; preview host must be explicitly permitted. No wildcard.
6. Configure environment variables in the company's Vercel dashboard (see `.env.example`). Keep all secrets server-side; never paste credentials into GitHub, chat or JavaScript. No variable uses the `NEXT_PUBLIC_` prefix; only the Turnstile public site key is passed to the browser. Generate a random secret of at least 32 characters for `CONTACT_RATE_LIMIT_SECRET` (e.g. using a secure password generator). Keep preview keys separate from production wherever possible. For the preview, use test-only routing destinations and do not send real customer messages.
7. Initially leave `CONTACT_ENABLED=false`. Enable only once all required configuration is present and the target environment is approved. Verify every enquiry type using test messages, success and failure handling, shared mailbox reply-to, and mobile layouts. Turnstile tokens must verify online; the test suite uses mocks, not live accounts. Use DNS-only (unproxied) Cloudflare website records unless an appropriately configured trusted proxy is required, so the rate limit can distinguish visitors. Verify the Vercel-controlled `x-vercel-forwarded-for` header and quota behaviour before public launch.
8. Review the final data protection wording, privacy notice (email enquiries, hosting, Turnstile, optional analytics, retention and processors), cookie behaviour, and provider processing arrangements. The app does not intentionally retain enquiry bodies in Supabase; they are delivered to company mailboxes. Rate limits store keyed hashes rather than raw IPs with cleanup for entries older than 24 hours on subsequent submissions. A scheduled cleanup should be added if strict maximum retention is required.
9. Only after approval, deploy the reviewed commit to production, attach the primary domain and configured redirects in Vercel, change website DNS records in Cloudflare, leave Microsoft 365 records untouched, and verify HTTPS, all site routes, actual email delivery and redirects. Keep the existing Pages setup available as the rollback plan.

## Security and handover

Form routes use fixed internal enquiry IDs, server-only database lookups, input size checks, Turnstile verification, an atomic database quota, a honeypot, a restricted origin list and plain-text email. The database script enables RLS, revokes public access and grants only the required backend permissions. Provider failures produce generic user messages and no secrets or destination addresses are returned. The first release intentionally does not have a public administration login or stored message history; a properly authorised staff administration area can be added later. Manage destinations privately in Supabase initially.

Keep GitHub, Vercel, Supabase, Resend and Cloudflare under company control. Use individual administrator logins and MFA, company billing and documented recovery details. Rotate secrets when a maintainer leaves, grant access only as needed and keep the lockfile committed.
