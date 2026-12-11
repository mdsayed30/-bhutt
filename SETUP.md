# Notebook setup (about 10 minutes, all in the Supabase website)

1. supabase.com -> New project. Wait until it is ready.
2. **Authentication -> Users -> Add user** (twice): one e-mail + password for Sayed, one for Anusha. Tick "Auto confirm user".
3. **Authentication -> Sign In / Providers -> Email**: turn OFF "Allow new users to sign up" (so nobody else can make an account).
4. **SQL Editor -> New query**: open `notebook_setup.sql`, change `PUT_SAYED_EMAIL_HERE` and `PUT_ANUSHA_EMAIL_HERE` (bottom, STEP 3) to the two e-mails, press Run. The last line must show 2 rows (Sayed, Anusha).
5. **Project Settings -> API**: copy the **Project URL** and the **anon public** key. NEVER use the service_role key.
6. Open **Gift-Owner** -> song screen -> editor -> **Notebook connection** -> paste both -> **Save & test** -> then press **Visitor file** and send that Gift-Visitor.html.
7. Both of you open the notebook (Our Little Notebook) and sign in with your own e-mail/password.

Sync: the page checks for new pages every 8 seconds and when you come back to it (no Realtime socket needed). The SQL also switches Realtime on for the table.

**Already set up the older notebook?** Just run the new `notebook_setup.sql` again (SQL Editor). It is safe to re-run and adds letters, editing and favourites without touching your saved pages. Until you do, the notebook still works (writing pages only) and shows a note on the Letters tab.

---
## Voice Memories connection (added)
Both `Owner/index.html` and `Visitor/index.html` must carry the SAME Project URL + Publishable key.
If the Visitor ever says voice memories are "not available", the connection is missing in that copy:
`python3 Supabase-Setup/set-supabase-config.py --url https://YOURPROJECT.supabase.co --key YOUR_PUBLISHABLE_KEY`
then `python3 Supabase-Setup/set-supabase-config.py --check --online`. See VoiceMemories-Docs/v2/REPORT.md.


## Background music live sync
Run `bg_music_sync_setup.sql` once in SQL Editor (after notebook_setup.sql). Owner must be signed in to the notebook when pressing **Use** on Background music. Visitor then loads the song from Supabase automatically.
