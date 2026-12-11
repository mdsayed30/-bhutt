# Mobile Performance Test Report — ONLY_FOR_YOU_V12

Date: 2026-12-11  
Target: Anusha’s Android phone (mid/low-end; TikTok also struggles)

## What was tested (desktop mobile emulation — NOT a physical Android device)

Test environment:
- Local HTTP servers for Kunjo-Visitor and Kunjo-Owner
- Browser mobile screenshot viewport (~750×1624 CSS px)
- Coarse pointer / mobile heuristics triggered `lite` mode
- Navigation through welcome, song, reasons, galaxy (“Written In The Stars”), story intro
- Checked OWNER flag, editor visibility, particle counts, animation counts, JS heap

**This is not real-device testing.** A physical Android phone is still required to confirm:
- Touch latency and button response under real thermal throttling
- Scroll smoothness on long letter/notebook lists
- Audio playback + lyric sync under load
- Photo decode cost on a 2–4 GB RAM device
- PWA install, service-worker update, and offline shell
- Keyboard covering inputs (notebook / letters)

## Problems found

1. **`lite` mode was too narrow**  
   `const lite = innerWidth < 600` ran once at parse time. Many phones report ≥600 CSS px (or open in a wide tab), so they got desktop particle counts: up to **8,500 + 2,600** star pixels in the galaxy backdrop, 200 twinkling stars, 14 petals, 20 sparks, etc.

2. **Too many concurrent CSS animations**  
   Welcome screen alone had ~190–200 active CSS animations (petals, hearts, sparks, drifts).

3. **Expensive paint effects on mobile**  
   `backdrop-filter`, heavy `box-shadow`, and `filter: blur` on screen transitions stayed on for widths above 700px.

4. **Idle / background cost**  
   Animations could keep running when the tab was hidden; limited pause behaviour.

5. **Large single HTML (~6.2 MB)** with embedded base64 photos  
   Parse + memory cost is inherent; photos use on-demand blob URLs (good), but the text payload still loads at once.

## Optimizations applied (Visitor + Owner)

| Change | Effect |
|--------|--------|
| Smarter `lite` detection | Activates on max-width 700px, coarse pointer, Android/iPhone UA, Save-Data, ≤4 GB `deviceMemory`, or ≤4 cores |
| Galaxy stars (lite) | Band 1800→700, scatter 500→180, animated 110→55, clouds 12→7 |
| Galaxy stars (desktop) | Also reduced (8500→4500, 2600→1400, 200→140) for safety |
| Ambient particles | Petals 4/10, hearts 2/6, sparks 6/14 (lite/desktop) |
| Lyric canvas particles | 8 (lite) / 20 (desktop) |
| Unlock heart petals | 8 on lite |
| Sky canvas DPR | Max 1.0 lite / 1.5 desktop |
| Mobile CSS (`v12-perf`) | No backdrop-filter; fewer particles; no heavy shadows; pause animations on inactive screens; hide `#fx`/`canvas` when tab idle |
| `v12-fixes` | `contain:paint` on photos; safe-area padding; short-screen CTA padding |
| Visibility handler | Stronger idle class + passive touch hint |
| Service worker | Cache bumped **v22 → v23** so installed PWAs refresh |

## Measured improvements (emulation, after optimisations)

| Metric | Before (non-lite) | After (lite) |
|--------|-------------------|--------------|
| Ambient FX nodes | 43 (14+9+20) | 12 (4+2+6) |
| CSS animations (welcome) | ~197 | ~118 |
| Animated sky stars | 200 | 55 |
| JS heap (approx) | ~38 MB | ~27–39 MB (varies with base64 parse) |
| Owner controls on Visitor | Hidden | Still hidden (`OWNER=false`, editor `display:none`) |

Visual quality: galaxy, petals, and transitions remain cinematic; density is lower on phones so motion stays smoother.

## Visitor vs Owner

- Same performance path; both use the new `lite` logic.
- Visitor: `OWNER = false`, timestamp editor not shown.
- Owner: `OWNER = true`, editor available on song screen.

## Still needs a real Android phone test

1. Open Visitor on Anusha’s phone over HTTPS (or localhost via USB debug).
2. Walk every chapter while watching for stutter, especially:
   - Written In The Stars
   - Story / photo slides
   - 8-heart unlock cinematic
   - Living Painting / hidden experiences
3. Scroll letters + notebook with many entries.
4. Background the app 30s and return — effects should stay paused / recover cleanly.
5. Install as PWA twice online so **v23** cache replaces the old one.
6. Confirm TikTok-level load: if the phone is already warm/throttled, prefer “Open without music” first, then play the song.

## Files changed

- `Kunjo-Visitor/index.html`
- `Kunjo-Owner/index.html`
- `Kunjo-Visitor/service-worker.js` (v23)
- `Kunjo-Owner/service-worker.js` (v23)

Original ZIP preserved at `_backup-original-v12/ONLY_FOR_YOU_V12-original.zip`.
