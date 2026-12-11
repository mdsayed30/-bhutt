# Shared notebook fix - report (7 Dec 2026)

## Root cause
The Supabase URL + key are saved by "Notebook connection > Save & test" only in the OWNER's browser storage (localStorage), never in the file.
"Visitor file" copies them into the Visitor HTML only if they are in storage at that moment, and it silently built a Visitor file with an EMPTY
`nb-config` when they were not. The Visitor file in the ZIP was exactly that: empty config -> "not connected yet".
Secondary: Owner and Visitor used the same session storage key (same browser = shared login).

## Fixes (Owner + Visitor index.html; design/features untouched)
1. "Visitor file" now validates the connection (URL, key, not service_role / sb_secret), falls back to the typed fields, VERIFIES it was written
   into the file, and refuses to build a Visitor file without it (clear message) instead of silently producing a broken one.
2. Visitor accepts a connection saved in its own browser, and shows a small "paste connection" form instead of a dead end.
3. Owner and Visitor sessions use separate storage keys. Publishable keys (sb_publishable_...) accepted; sb_secret_ / service_role refused.
4. New Supabase-Setup/notebook_fix_migration.sql: matches sanvorix@gmail.com / amenaanugida@gmail.com to their Auth ids (repairs stale ids, no
   duplicates), drops every old policy on the 3 tables and recreates the correct set (both members read all entries; each writes/edits/deletes
   own; favourites private per person). RLS stays ON. No data deleted.

## YOU MUST DO (I cannot - no network, no keys here)
1. Run notebook_fix_migration.sql in Supabase > SQL Editor.
2. Open Owner/index.html > editor > Notebook connection: paste Project URL + Publishable key > Save & test.
3. Press "Visitor file" -> new Gift-Visitor.html contains the connection. Send that one to Anusha.

## Tests
PASSED: both files load with no JS errors.
NOT TESTED (needs your real Supabase + two real logins): sign-in of both accounts, member matching, RLS, cross-user sync, edit/delete,
refresh/sign-out persistence, unauthorized account refusal. Cross-user sync is NOT verified - I did not fake it.
