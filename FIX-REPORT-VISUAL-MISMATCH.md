# Fix: downloaded Visitor looked different from Owner

ROOT CAUSE: the "Visitor file" button exported `window.__SRC0`, captured with
`document.documentElement.outerHTML` in a script in the MIDDLE of the page. That is a half-parsed
DOM snapshot: everything placed after that script (the secret-experiences and reward styles/scripts,
v12-fixes-js, v12-offline-js, the closing markup) was missing, and JS-created nodes/styles from
earlier scripts were baked in and then run again. So the Visitor was not the Owner design.

FIX (Kunjo-Owner/index.html, one place): __SRC0 now holds the PRISTINE served HTML of the Owner
page (same-origin request of its own address, works from the offline cache). Only `const OWNER = false;`,
the Supabase block, bed music and lyrics are changed. If the pristine source cannot be read (page opened
from a local file) the button refuses with a clear message instead of making a broken Visitor.
Kunjo-Visitor/index.html was regenerated the same way.

TEST: headless Chromium, 390x844 @2x mobile, real "Visitor file" click on Owner, downloaded file
rendered next to Owner on all 14 screens: scroll heights, image sizes, page width identical; the only text
difference between Owner and generated file is the OWNER flag (+ lyrics offset line). No page errors.
Open the Owner from its https address when pressing "Visitor file".
