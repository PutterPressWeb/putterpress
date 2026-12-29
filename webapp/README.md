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

## Reader and administrator portal
- /login: shared email-and-password sign-in with a password reset link. /admin-register: separate invite-only first-time administrator setup URL; share only with approved administrators. Setup requests use generic responses and the approved invitation list. Supabase verifies a single-use token and sets the password; the role is granted only after verified setup.
- /register: role selection. /tgb and /gk are permanent short reader entry routes that carry the magazine source to /register/reader. Reader/club/advertiser self-service workflows are not open yet.
- /dashboard: verify the signed-in user's server-managed roles and direct an administrator to /admin. All admin views and updates recheck the role server-side.
- /admin: circulation metrics; the percentage is the number of active, linked original subscriptions divided by the original completed list count. Missing imports are represented as unavailable, not zero. New registrations are counted separately.
- /admin/contact: manage the six existing destinations. Edits are authorised and audited. /admin/subscribers: paginated registered readers, original circulation records and administrator invitations.
- Apply db/portal.sql only once to the company-owned project (migration portal_admin_foundation); do not reapply to a database where it has already been installed. Original records are append-only; no source data is imported by this migration.
- PORTAL_ENABLED=true and SUPABASE_PUBLISHABLE_KEY must accompany the existing production-only email and Supabase settings. No secret key is exposed to a browser. /admin-preview is illustrative, read-only, and exists only on Preview deployments. Production never displays this demo.
- Administrator email addresses are pre-approved in the database, not source control. Never grant an administrator role on the basis of a self-selected account type; check verified identity and a server-managed role.
- Before promotion: verify the production site sign-in and email delivery with an approved administrator, confirm the server-only role gate, and load source circulation lists through a reviewed import. The QR routes must be tested on the custom domain before print.

### Original print circulation baseline
The circulation reconciliation workbook provides original Alistair mailing records. Apply `db/legacy-mailing-provenance.sql` after `db/portal.sql` to retain source cells, sheet, row and provisional club UID/classification. Source data resides in the company database, never in the repository. Preserve all rows including duplicates/unmatched records; club link suggestions are not reader verification. Digital source lists are not yet supplied. Job titles are populated only where the original recipient field explicitly identifies a role.

### Original subscriber filters
Apply `db/original-subscriber-filters.sql` once after `db/portal.sql` and `db/legacy-mailing-provenance.sql`. This creates a service-only, security-invoker read-only view and admin-only filter options function. Filters are applied to the original mailing list before sorting and pagination. A registered record means a linked reader subscription; provisional club matches are independent. No mailing records are edited.

### Club matching and contact corrections
Apply `db/legacy-reconciliation-revisions.sql` after the original subscriber filters, followed by `db/club-matching-and-record-edits.sql`. The club directory is a **read-only copy** of the 2,933-UID Club coverage worksheet of the privately held Putter Press Circulation Reconciliation workbook (SHA-256 30b5af0b62342cb7c76d904f2df404c2510a668f1ac35ce875343edce4616829). An administrator-side import populated 5,573 ranked original proposed/alternative candidate relations, joining mailing ID to the existing source_ref. The original workbook and all per-contact data must stay outside GitHub. After importing apply `db/lock-club-directory-snapshot.sql` to remove runtime insertion rights on the directory and candidates.

- `/admin/matching`: review unmatched mailing groups (exact source organisation + postcode; missing keys treated individually), and master clubs with no linked mailing record. The latter is a **coverage indicator**, not proof a club never receives a magazine. Review suggested candidates or search the complete directory. Explicitly select records, choose a UID and enter a note; manual matching does not change their mailing addresses or subscriptions.
- `/admin/subscribers/[id]`: edit effective recipient, role, email, club/organisation and mailing details. Changing the club name clears the provisional link for re-review. History records the actor, reason, complete effective snapshot and timestamp, without modifying the imported mailing cells.
- Exact standalone extracted roles have been removed from the beginning of the effective display address only. The original prefix and address remain in the imported snapshot, and the structured job title remains separate.
- `/dashboard/records/[id]`: self-service changes to name, job title and mailing address for an authenticated user with an active, explicitly linked subscription. Reader edits cannot alter the club UID, club name, contact email or subscription. This is ready for verified claims; reader registration and the club manager approval/claim workflow are **not** opened by this release.
- All tables/views are service-only (RLS, no browser grants), original records and automated reconciliation remain immutable, and corrections are append-only. Review functions check the actor and expected latest revision; batch links are transactional. Future printer exports should include the effective address and separate role, and retain every qualifying legacy subscription until circulation migration is complete. No merge, cancellation or deletion is performed here.

### Web-supported affiliations and complimentary print policy
Apply `db/web-supported-reconciliation.sql` after club matching. A publisher-reviewed, public professional affiliation can be recorded as a provisional Web-supported match with evidence URL and an explicitly sourced job title (WEB). It is not verification that the named person owns the existing mailing record. The linked master club name and postcode are displayed independently of the actual mailbox or delivery address. Never move a print address automatically on the basis of a web result.

Apply `db/print-eligibility.sql` and then `db/print-club-confirmation.sql`. The `/admin/print` screen shows the effective original print allocations and new approved complimentary allocations alongside unresolved possible matches. Existing records stay in circulation; existing duplicates are review flags, not automatic cancellations.

Policy enforcement:
- Each print magazine is independent: TGB and GK each have one automatic complimentary club slot.
- Existing print records remain eligible after a trusted identity claim is verified; linking them does not create an additional physical copy.
- Automatically approve a new complimentary copy only for a club on the master directory when the recipient's membership/association is verified, the specific magazine's no-copy confirmation has been recorded, the original print baseline is loaded, and no prior allocation or unresolved matching candidate exists for that club and title. Unidentified residential deliveries are not exhaustive evidence of a vacancy, hence the need for a club confirmation.
- Other requests go to the administrator queue. An explicit reason and administrator permission are required to approve an exception; a claim cannot be approved until verified. A database trigger rejects active print subscriptions without a matching approved entitlement; verified claims and automatic vacancy checks are transactional. Manual club links share the club/title approval locks.
- The verified membership and legacy claim tables are populated only by a future authorised verification workflow. No public registrations, approvals via an unverified club name, or paid-print checkout have been opened by this change. Paid subscription activation will need its own payment-verified path. The original print/legacy records are not removed if a new club allocation later conflicts with newly matched evidence; staff review the multiple-copy flag.

### Protected portal routes and reader edits

- In production, the proxy redirects unverified GET/HEAD navigation to `/admin` and `/dashboard` (including child routes) to login, without intercepting public registration or setup flows. Pages and server actions still enforce their own role and ownership checks.
- Deploy `db/reader-record-auth-boundary.sql` in the company Supabase project before deploying the reader-edit action. This adds a service-role-only RPC; reader edits always require an active subscription linked to the caller, even if the caller also has an admin grant. Admin edits keep their existing RPC.
- Run `npm test` for the route and form regression tests. Verify the new RPC is unavailable to `anon` and `authenticated` and returns `forbidden` for an actor without an active linked subscription before deployment.
