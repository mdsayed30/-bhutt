# Voice Memory Restore & Offline Integrity Report
**Date:** 2026-12-11  
**Source reference:** ONLY_FOR_YOU_V12 (3).zip  
**Base project:** ONLY_FOR_YOU_V12 (4).zip (offline-capable)  
**Output:** ONLY_FOR_YOU_V12.zip

## Executive summary

After a full binary and structural comparison of both projects:

1. **The complete Voice Memory system (GBVoice) was already present and byte-identical in V12(4)** in both Owner and Visitor builds.
2. No Voice Memory feature code, CSS (injected by the voice module), IndexedDB queue, Owner collection UI, recording controls, Supabase upload path, or Owner/Visitor separation was removed by the offline update.
3. Two **accidental regressions** introduced during the offline work were found and fixed (not Voice-specific, but they affected app integrity).
4. Offline features (Service Worker v24, network indicator, notebook offline queue, caching) were preserved.

## Detailed comparison

### Files that differ between V12(3) and V12(4)

| File | Change |
|------|--------|
| `Kunjo-Owner/index.html` | Offline CSS/JS, notebook offline queue, minor comment cleanup, SW-related |
| `Kunjo-Visitor/index.html` | Same as Owner |
| `Kunjo-Owner/service-worker.js` | v23 → v24 offline shell |
| `Kunjo-Visitor/service-worker.js` | v23 → v24 offline shell |
| `OFFLINE-CAPABILITY-REPORT.md` | New in V12(4) only |

All other files (photos, icons, manifests, Supabase SQL/JS, VoiceMemories-Docs, song.mp3, lyrics) are identical.

### Voice Memory status

| Component | V12(3) | V12(4) before fix | After fix |
|-----------|--------|-------------------|-----------|
| `<script id="gbv-voice">` (79,126 bytes) | Present | Present, **identical** | Unchanged (identical) |
| Owner FAB + panel ("Anusha's Little Voice Memories ♡") | Yes | Yes | Yes |
| Visitor recording + consent + 3-dot controls | Yes | Yes | Yes |
| IndexedDB upload queue + offline note | Yes | Yes | Yes |
| MediaRecorder (Opus/WebM), WebM duration fix | Yes | Yes | Yes |
| Supabase `voice_memories` table + storage bucket paths | Yes | Yes | Yes |
| `Supabase-Setup/voice_memories_setup.sql` | Identical | Identical | Identical |
| `Supabase-Setup/voice-memories-source.js` | Identical | Identical | Identical |
| OWNER / Visitor flag separation | Correct | Correct | Correct |

**Conclusion:** Nothing Voice Memory–related needed restoring from V12(3). The offline report itself already stated: *"Voice Memories already had an IndexedDB queue; left intact."*

## Bugs found in V12(4) and fixed

### 1. Broken `lastIndexOf('</body>')` (Owner + Visitor)
- **Symptom:** A newline was introduced inside the search string, producing `lastIndexOf('\n\n</body>')`.
- **Impact:** The Owner "Visitor file" export could fail to inject the PWA/install script at the correct place because `</body>` was no longer found.
- **Fix:** Restored to `lastIndexOf('</body>')` in both `Kunjo-Owner/index.html` and `Kunjo-Visitor/index.html`.

### 2. Reduced `v12-fixes-js` (Owner + Visitor)
- **Symptom:** The visibility / idle helper was simplified; the call to `window.__v12StopHeavy` when the tab is hidden was dropped.
- **Impact:** Background canvas/animation soft-stop could stop working when the page is backgrounded (battery / jank on mobile).
- **Fix:** Restored the full V12(3) `v12-fixes-js` body while keeping the separate `v12-offline-js` network indicator and precache logic.

## What was intentionally preserved from V12(4)

- Service Worker **v24** (network-first navigation, cache-first static assets, PRECACHE message)
- Offline status pill (`#net-ind`)
- Notebook offline write queue + local cache of entries
- All photos, song, lyrics, chapters, games, secret experiences
- Mobile performance / lite-mode behaviour
- Supabase configuration and sync behaviour

## Offline behaviour of Voice Memory (technical limits)

| Action | Online | Offline |
|--------|--------|---------|
| Record (Visitor/Owner with consent) | Yes | Yes (stored in IndexedDB queue) |
| Auto-upload when back online | Yes | Queued → flushes on `online` |
| Owner list / play / download / delete | Yes (Supabase) | List/play of **already fetched in this session** only; new network fetches fail until online |
| Cross-reload offline playback of past cloud clips | No (by design in both V3 and V4) | Same |

No invented replacement recordings or content were added.

## Test results (static / structural)

| Check | Result |
|-------|--------|
| `gbv-voice` present and equal in Owner & Visitor | Pass |
| `const OWNER = true` (Owner) / `false` (Visitor) | Pass |
| `lastIndexOf('</body>')` correct | Pass |
| `v12-fixes-js` includes `__v12StopHeavy` | Pass |
| `v12-offline-js` + offline CSS present | Pass |
| Service Worker files present (v24) | Pass |
| HTML closes with `</html>` | Pass |
| Voice brace balance in script | Pass (676 / 676) |
| Supabase voice SQL/JS unchanged | Pass |

**Not run in this environment:** live microphone on a physical Android device, real Supabase project, airplane-mode PWA walkthrough. Those still require a phone + your Supabase project as noted in the existing test reports.

## Deliverable layout

```
ONLY_FOR_YOU_V12/
  Kunjo-Owner/     (corrected offline build, OWNER=true)
  Kunjo-Visitor/   (corrected offline build, OWNER=false)
  Supabase-Setup/
  VoiceMemories-Docs/
  …docs…
  VOICE-MEMORY-RESTORE-REPORT.md  (this file)
```

Original ZIPs remain untouched in attachments as backups.
