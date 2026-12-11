# GiftBox test report (8 Dec 2026)

## Passed: headless Chromium, 390 px phone size, Supabase MOCKED in the browser
Owner and Visitor: screens 1-13 open with no JavaScript errors; song plays; editor only in Owner and released after the song screen;
no sideways overflow; reopen offline; Owner saves a page and Visitor receives it; favourite on; edit survives sync and shows after save;
Visitor letter reaches Owner; session and data persist after reload; sign out. "Visitor file" output contains the connection and install script.

## Passed: your SQL on a local PostgreSQL 16 with a stand-in for Supabase auth
notebook_setup.sql and notebook_fix_migration.sql run and re-run with rows kept; writing as the other person refused;
other person's entries cannot be changed or deleted; favourites private; a third account sees nothing; anonymous access refused.

## NOT tested
- Your real Supabase project and the two real accounts. Mocked sync does not prove real cloud sync.
- Real Android phone: installing, keyboard, audio, smoothness, file picker.
- PWA install prompt and update from the old installed version.
- Not exercised individually: every game and button, letter edit/delete, search and filters, custom background song, landscape layout.
- The error-path fixes (refresh failure, typing during save, sign-out cleanup) were not triggered in tests.
- Lyric timing against the audio.
