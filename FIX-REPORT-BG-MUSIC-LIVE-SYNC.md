# Fix: Background Music live Supabase sync

## Problem
Owner background-music changes required exporting a new Visitor HTML (music was only baked into `bed-data`). Anusha’s existing Visitor site did not pick up song changes.

## Solution
1. **New SQL** `Supabase-Setup/bg_music_sync_setup.sql`
   - Table `public.site_config` (public read, notebook members write)
   - Public storage bucket `site-assets` for the WAV slice
2. **Owner “Use”**
   - Still saves locally (IndexedDB)
   - Uploads WAV to `site-assets/bg-music/bed.wav`
   - Upserts `site_config` key `bg_music` with path, volume, name
   - Requires notebook sign-in (same session as notebook)
3. **Visitor**
   - On load: reads `nb-config`, fetches `site_config` + public audio URL
   - Applies music into the existing BED Web Audio engine
   - Polls every 12s and on tab focus so mid-session Owner changes apply
   - Embedded `bed-data` remains offline fallback only; **live wins**
4. **Preserved**
   - “Open Your Surprise” / “Open without music” → `bedStart()` on user gesture (Chrome audio activation)
   - Voice Memories completely separate
   - Notebook, lyrics, photos, PWA unchanged
   - Visitor HTML only needs republish when **code** changes, not when the song changes

## How to test
1. Run `bg_music_sync_setup.sql` in Supabase.
2. Owner: sign in to notebook → set a new background song → Use.
3. Open/refresh the **same** Visitor URL (no new download).
4. Confirm new music after “Open Your Surprise”.
5. Change song again in Owner; refresh or wait ~12s on open Visitor.

## Note
First-time setup still needs the Supabase URL/key inside Visitor once (existing `nb-config`). After that, music-only changes sync live.
