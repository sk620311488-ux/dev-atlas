# DevAtlas release waitlist

GitHub Pages uses an explicit opt-in email form, separate from browser-stored projects. The selected existing non-master Supabase project contains an isolated `devatlas_waitlist_subscribers` table and a standalone `devatlas-waitlist` Edge Function. No existing project tables, policies, authentication settings, or functions are changed.

- Schema: `schema.sql` (deployed as migration `devatlas_waitlist_isolated_signup`).
- Endpoint: `index.ts` (JWT gateway enabled; the browser uses only a public legacy anonymous key).
- Public clients cannot read or write the table or execute the restricted server RPC. The API returns only a generic acceptance result, never email addresses or whether an address is already registered.
- The function checks origin, small JSON payload, address format, explicit consent and honeypot; database enforces unique case-normalized addresses and limits accepted new registrations to 250/day and 10,000 total. Origin restrictions and the public key are not authentication or a complete anti-bot system.
- No payment, email delivery, credential storage, workspace synchronization, or mailing service is configured. New registrations are **unverified**. Before sending release announcements, configure a verified sending domain/email provider, single-purpose confirmation workflow and self-service unsubscribe mechanism. Send only to verified addresses that have not opted out. Do not export or upload unverified addresses to a campaign service.
- Admin review is available only via the selected Supabase dashboard, under Table Editor → `devatlas_waitlist_subscribers`. To inspect the aggregate counts without exporting personal information:
  ```sql
  select count(*) as requests,
         count(*) filter (where confirmed_at is not null and unsubscribed_at is null) as eligible
  from public.devatlas_waitlist_subscribers;
  ```
- Treat signup addresses as private, limit administrator access, and establish a retention/deletion procedure for stale unconfirmed requests before wider promotion. If abuse is observed, disable the public endpoint and add a robust challenge/rate-limit mechanism.
- Website configuration is `src/lib/waitlistConfig.mjs`; the public anon JWT is compatible with the gateway. Never publish a service-role key. The production CSP allows only the selected Supabase origin for the waitlist.

SQL validation used an example.invalid address in a rolled-back transaction, checked consent, deduplication and explicit table/RPC grants.
