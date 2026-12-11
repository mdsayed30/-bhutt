GIFT - For Anusha (V7)   two files

Gift-Owner    = for YOU. Has the Timestamp Editor (Start/End, Sync all lyrics earlier/later, Save, Copy JSON, Preview).
Gift-Visitor  = for the visitor / Anusha. Same song, lyrics and design, NO editor at all.

HOW TO MAKE A VISITOR FILE WITH YOUR OWN TIMES
  1. Open Gift-Owner, go to the song screen, open the editor (the arrow).
  2. Change times / press "Sync all lyrics" earlier or later until it matches the song. Press Preview to listen.
  3. Press "Visitor file". It downloads Gift-Visitor.html with exactly those times baked in. Send that one.

Each folder has index.html (song embedded - works by tapping the file) + song.mp3 + lyrics-v6.json (the 10 lyrics with times).
Song: 46-second clip of the original (original 0:11 -> 0:57).


PWA APP BUILD (added)
  - Owner and Visitor each have their own manifest.webmanifest, service-worker.js and icons/.
  - Host the Owner folder and Visitor folder on HTTPS (for example, your existing HTTPS hosting).
  - Do NOT open index.html directly as a local file: PWA installation and service workers require HTTPS (localhost is allowed for development).
  - Open the hosted Owner URL in Android Chrome > menu (three dots) > Install app / Add to Home screen.
  - Share the hosted Visitor URL with Anusha; she can install her Visitor app separately.
  - The service worker caches only the app shell and static song/lyrics/icon assets. Supabase API, authentication, storage and private notebook data are not cached.
  - Offline mode can open the cached app shell, but shared notebook sign-in and cloud saving still require internet. Unsynced note drafting is not silently claimed as cloud-saved.
