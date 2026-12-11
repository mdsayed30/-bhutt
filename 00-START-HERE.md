# Hridoy Kunjo (হৃদয়কুঞ্জ) — Golden Hour · V9

Folders:
- Kunjo-Visitor = Visitor app (icon = screenshot from the cosmos sunset video). Home-screen name: Kunjo
- Kunjo-Owner   = Owner app with the timestamp editor. Home-screen name: Owner
(Older docs inside still say "Owner" / "Visitor": same two folders.)

V9 changes
- LAG FIX (sync): the notebook used to download up to 500 full notes every 8 seconds and compare them. That gets slower
  as notes grow. Now every 8 s it asks only for the newest note, the count and the newest edit (a few bytes) and downloads
  everything only when something changed (plus a full safety refresh about once a minute). Less data, less battery, no jerk.
- Shorter app names: "Hridoy Kunjo" (Visitor) and "Kunjo Owner" (Owner).
- Cosmos-flower theme (Visitor): the falling petals are now pink cosmos blossoms with a golden centre, plus a soft sunset glow
  at the bottom. CSS only (same 14 / 8 elements as before), so no extra lag. Hidden on the lyrics scene and in reduced-motion.
- Service-worker cache v15: installed apps pick up the update. Open the app twice while online.
  If the old name/icon still shows: remove the app and add it again.
- Earlier V8 lighter blurs are kept.

V9 final additions (Visitor only, Owner untouched)
- Golden Hour letter: a 6th "Open When" letter, "Open At Golden Hour". It opens only between 5:00 and 5:59 pm
  (phone's local time). At any other time it shows a short note with a countdown. Add ?golden to the address to preview it.
  The letter text is in the LETTERS list in Kunjo-Visitor/index.html, edit freely.
- Real photos: ALL 10 "Our Story" slides and the "Living Painting" game now use real screenshots from the cosmos
  sunset video (Kunjo-Visitor/photos/1.jpg ... 10.jpg and painting.jpg, about 1.3 MB in total). Nothing drawn is left there.
  In the Living Painting the five hidden lights now sit on real things (sun, flowers, the green glimmer).
  To use your own photo on a slide, replace that jpg or change src in the MEMORIES list.
- Captions changed to match the real photos: "garden" (no longer moonlit) and "sunset" (no silhouettes).
- Service-worker cache v15 (photos cached for offline).

## V10 (Visitor only) — experience quality upgrade
- 8-heart reward: the unlock screen is now a cinematic. Fireflies swirl together into a glowing heart that beats (lub-dub) with
  heart-shaped ripples, rising sparks and drifting cosmos petals. A heart-shaped window inside it slowly cross-fades through
  your 10 real photos. The message, names and buttons appear after the heart has formed (~5-9 s).
- Impossible Library: a correct answer now really opens the book into a full reading view (illustrated page, 5 pages + "The End"),
  with Previous/Next, swipe, arrow keys, page dots, "Close book" and "Back to the shelf". It never closes by itself.
  Solved books stay unlocked (saved on the phone) and can be reopened any time. Answers accept "the clock", "an echo", etc.
  Book text lives in the BOOKS list in index.html (search "THE IMPOSSIBLE LIBRARY") — edit freely.
- Butterfly Effect: ~850 individual glowing fireflies drift in the dark, gather and form a butterfly whose wings keep flapping,
  with light trails and falling sparks. Your 3 choices change colours, add a lantern glow / pond ripples / rose petals / music
  notes / a lit window, and the endings (share the light, sunrise, open sky) change the scene. The old "\n" text bug in the
  ending summary is fixed.
- Images: this build uses the real photos already in /photos. Replace photos/N.jpg to swap any picture.
- Service-worker cache v16.
