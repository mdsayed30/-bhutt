# Setup and deployment

## 1. Database (Supabase > SQL Editor)
- New project: follow Supabase-Setup/SETUP.md (create both users, turn sign-ups off, put both e-mails into notebook_setup.sql, run it).
- Existing project: run notebook_setup.sql again with both e-mails filled in, then notebook_fix_migration.sql. Neither deletes notes.
- Check that the two e-mails in notebook_fix_migration.sql are the right ones.

## 2. Host
Upload only the `Owner` folder and the `Visitor` folder to HTTPS hosting, as two separate paths.
Do NOT upload `_backup-original` or `Supabase-Setup`.

## 3. Connect
1. Open the hosted Owner app > song screen > editor arrow > Notebook connection.
2. Paste the Project URL and the Publishable key (never a secret / service_role key) > Save & test.
3. Press "Visitor file". Rename the download to index.html and replace Visitor/index.html with it. Upload again.

## 4. Install on Android
Remove any previously installed GiftBox apps first (the app identity changed). Open each address in Chrome > menu > Install app.
Open the app twice while online after any update.

## 5. Check with the real accounts
Sayed signs in on Owner, Anusha on Visitor. Each writes a page and a letter, confirm the other sees it within about 10 seconds,
edit one, favourite one, close and reopen.


---
VOICE MEMORIES (new): see VoiceMemories-Docs/1-SETUP-GUIDE.md and run Supabase-Setup/voice_memories_setup.sql once.

## Background Music live sync (new)

1. In Supabase SQL Editor, run `Supabase-Setup/bg_music_sync_setup.sql` once.
2. Open Owner, sign in to the notebook (same account as before).
3. Background music → Choose song → From/To → Try → **Use**.
4. Open or refresh the **same** existing Visitor URL. New song plays without downloading a new Visitor HTML.
5. Voice Memories and Notebook are unchanged and separate from this.
