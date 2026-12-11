# Fix: Owner -> "Visitor file" export error

Symptom: Supabase shows "Connected", but Visitor file shows
"Could not put the connection into the Visitor file" and nothing downloads.

## Root cause
In the Visitor-file button handler (`#mkVis`, Kunjo-Owner/index.html) the saved
connection was written into `<script id="nb-config">` and success was judged by:

    if (h === h0 || h.indexOf(nj) < 0) -> error

`h === h0` means "the text did not change". When the Owner file already contains
the SAME Project URL + publishable key as the one saved on the phone (the normal
case after set-supabase-config.py or a previous export), the replacement is
byte-identical, so the check treated a perfect injection as a failure and aborted
before the download was created. Injection itself was never broken.

## Fix (only that check)
Success is now judged by reading the injected `nb-config` block back out of the
generated HTML and confirming its url/key equal the saved ones. If the block is
missing it is inserted. `<` is escaped as \u003c in the injected JSON.
Unchanged: URL/key validation, service_role / sb_secret_ rejection, bed music,
lyrics, PWA block, download code, Voice Memory, caching, sync.
Same patch mirrored into Kunjo-Visitor/index.html (inactive code there).

## Tests (headless Chromium, Android-Chrome UA, real button click)
- Original file, config identical to file: reproduces the toast, no download.
- Patched, identical config: Gift-Visitor.html downloaded (~6.45 MB).
- Patched, different config: downloaded; nb-config holds the new url/key.
- Generated file: OWNER=false, one nb-config element, no service_role/sb_secret,
  editor hidden, loads with zero page errors, reads the injected URL at runtime.
