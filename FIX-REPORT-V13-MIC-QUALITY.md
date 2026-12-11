# Fix Report — V13 Microphone Consent + Voice Quality

Date: 2026-12-12  
Base: ONLY_FOR_YOU_V12_HIDE_REC_LIGHT-1.zip (preserved untouched as original_backup)

## 1. Microphone permission experience

### Removed
- Large, illustrated “Record voice memories?” full-screen card (Screenshot 1 style).

### Replaced with
- Minimal elegant consent card (“Voice memories”) explaining private upload to Sayed’s Owner account only.
- Primary action: **Continue** → calls real `getUserMedia` so **Android Chrome shows its native microphone prompt** (Screenshot 2 style). The custom UI never fakes the browser permission dialog.
- Secondary: **Not now** → closes consent; she can browse without recording and turn it on later from the small control / menu.

### Permanent deny (“Never allow”)
- If the browser returns `NotAllowedError` after she chooses Never allow (or has previously blocked the site), Visitor shows a dedicated **Access needs the microphone** screen with clear Android Chrome steps to re-enable the mic.
- Page stays locked (`gbv-hold`) until she allows the microphone and taps **I allowed it — try again**.
- Does not attempt to close the tab or Chrome.

### Unchanged
- Recording still requires explicit consent + intentional enable path.
- No automatic recording before consent / grant.
- Owner Voice Memories collection remains Owner-only.

## 2. Voice Memories quality and duration

| Setting | Before | After |
|---------|--------|--------|
| Bitrate | 64 kbps | **128 kbps** |
| Segment rotate | 15 min | **20 min** (still splits long sessions safely) |
| Offline queue cap | 60 MB | **120 MB** |
| MediaRecorder timeslice | 1 s chunks | unchanged (reliable for long clips) |
| Audio constraints | Aggressive noiseSuppression + voiceIsolation (often muffles mobile voice) | **Milder**: echoCancellation + AGC, noiseSuppression off, ideal 48 kHz |

Pipeline notes (already present, preserved):
- Chunks collected every 1 s; complete Blob built on stop/rotate.
- IndexedDB queue retains blobs until Supabase upload succeeds; retries with backoff.
- Toast “Sent to Sayed ♡” only after a successful upload of a previously failed item.
- Meta marked uploaded after queue accept; failed uploads stay in queue for retry.
- Owner list shows duration, size, Synced status, playback, download controls.

**Honest testing limit:** This environment cannot run a real Android Chrome microphone or your live Supabase project. Structural checks (brace balance, patch presence, constraint strings) passed. **You must verify on a physical phone:** short clip, multi-minute clip, Owner playback duration match, and upload under real network.

## 3. Background music live sync

- Previous implementation preserved (Owner “Use” → Supabase `site_config` + `site-assets` bucket; Visitor polls ~12 s).
- **SQL must be run once manually** in Supabase SQL Editor: `Supabase-Setup/bg_music_sync_setup.sql` (safe to re-run).
- Voice recording path is separate from background music; no mixing.

## 4. Full-app notes

- Owner / Visitor architecture, photos, chapters, games, notebook, PWA, lyrics, and prior audit fixes left in place.
- No redesign of unrelated sections; no placeholder content.
- Original ZIP kept as `/home/workdir/artifacts/original_backup/` (untouched).

## 5. Files changed
- `Kunjo-Visitor/index.html`
- `Kunjo-Owner/index.html`
- This report

## 6. What still requires real-phone testing
1. Native Chrome mic prompt after **Continue**.
2. “Never allow” → Access Denied screen + unlock after enabling in Site settings.
3. Short and long (5–15+ min) recordings: clarity, full duration, Owner playback/download.
4. Live music change on the **same** deployed Visitor URL after Owner Use (after SQL is applied).
5. Layout / lag on the actual Android device under thermal load.
