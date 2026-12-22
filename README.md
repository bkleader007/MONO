# MONO

A responsive, chat-first Next.js PWA with Supabase authentication, connection requests, standard conversations and 24-hour text notes.

## Privacy model

Standard messages and notes are server-readable. The separate private chat pilot is experimental, uses one browser key per account and lacks forward secrecy and key recovery. Use synthetic data for testing. The offline cache contains only the offline page and icons.

## Local setup

1. Install Node.js 22.18+ and run `npm ci`.
2. Use an isolated Supabase project. Apply the SQL files in `supabase/migrations` in filename order. The project needs Auth, Realtime and pg_cron. Run SQL fixtures only in a disposable test environment.
3. Create an ignored `.env.local` with `APP_ORIGIN=http://localhost:3004`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never use a service role key in the client.
4. Configure Supabase Auth site URL and allow the exact `/auth/callback` URL for this origin. Configure SMTP and the templates in `supabase/templates` for authentication emails.
5. For Web Push, set `MONO_PUSH_SUBJECT` to a valid contact URL or mailto URI. Run `node scripts/init-push.mjs` once to generate the two local secret keys. Keep them stable and separate across environments.
6. Run `npm run dev -- --port 3004`. Open `/demo` for sample data or `/chats` to sign in. Installation and alerts are under Account → Install & notifications.

## Verification

Run `npm run typecheck`, `npm test` and `npm run build`. Use an HTTPS preview with a matching APP_ORIGIN, separate data and per-environment secrets to verify signup, two-user delivery, block behavior, browser installation and real notifications before production use.

Please report security concerns privately to the repository owner. Never include private messages, session data or secrets in issues.
