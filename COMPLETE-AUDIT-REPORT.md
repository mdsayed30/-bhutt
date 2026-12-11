# GiftBox audit report (8 Dec 2026)

Design, layout, colours, text and features are unchanged. Originals are in `_backup-original/`.

## Problems found and fixed (both index.html files unless noted)
1. Installed apps never received updates (the page was served from cache first). Now network first, cache when offline.
2. Owner and Visitor shared one cache name, and the manifest `id` could make Chrome treat them as one app on the same domain. Both are now separate.
3. Both apps had identical icons. Visitor icons now carry a small gold heart badge.
4. Owner: after leaving the song screen the editor stayed active, adding empty space to later screens.
5. Editing an entry: the old text could reappear after saving, and a redraw could discard typed changes.
6. Saving a page or letter could wipe words typed while it was saving, or on another page.
7. A temporary server error during session refresh signed the user out; simultaneous refreshes could collide.
8. Sign out left the previous person's unsent text on screen and did not revoke the session on the server.
9. A save retry during a background sync could be reported as failed.
10. The notebook redrew every 8 s even when nothing changed.
11. The "Visitor file" button produced a page without install/offline support.
12. Two broken CSS rules in the landscape layout.
13. Letter, search and edit fields could be hidden by the Android keyboard (handling added; not checked on a phone).
14. Animations on hidden screens kept running; background music queued audio events four times a second.
15. The Install button could cover controls. It now shows on the welcome screen only.

## Files changed
Owner/ and Visitor/: index.html, manifest.webmanifest, service-worker.js. Visitor/icons/*.
Database schema and SQL files: not changed. No new migration is needed.

## Remaining limitations
- Owner controls are hidden in Visitor, not secured by a server. They only change that device; notebook data is protected by sign-in and database rules.
- Anyone with the web address can read the text built into the pages (the "Open When" letters, captions).
- Notebook needs internet. Drafts stay on the device; there is no automatic offline sync (to avoid overwriting newer data).
- If one account edits the same entry on two devices, the last save wins.
- Only the newest 500 entries are loaded.
- Dream-list ticks and hidden hearts reset on reload (as before).
- Sync still downloads the entry list every 8 s while the notebook is open.
- A long custom background song makes the generated Visitor file large.
