# Fix: Restore mobile microphone permission flow (Voice Memories)

## Clarification
This is **not** about Background Music or Chrome autoplay.
This is Anusha’s **mobile microphone permission** so she can speak and have recordings reach Owner’s Voice Memories.

## What broke the popup
A later “v2” change stopped showing the first-visit permission dialog and instead called `getUserMedia` automatically ~250ms after load.

On mobile Chrome, microphone permission usually needs a **user gesture**. Auto-calling often means:
- no visible system permission prompt, or
- prompt fails / is skipped

So the “Chrome audio/mic activation popup” appeared to disappear.

## What was restored
1. **First visit (no prior consent)**  
   Visitor shows the full **“Record voice memories?”** dialog again (with mic illustration).
2. **“Allow microphone & start”**  
   Runs from that tap → browser microphone permission prompt → on Allow, recording enables and uploads continue to Supabase Voice Memories.
3. **“Not now”**  
   Closes the dialog; she can turn recording on later from the small mic control / menu (same consent path).
4. **Later visits**  
   If she already allowed once, no forced dialog; small control remains.
5. **Owner-only collection**  
   Unchanged. Voice Memories panel stays Owner-only.
6. **Background music live sync**  
   Untouched by this fix.

## Unchanged
- Supabase `voice_memories` table + `voice-memories` bucket upload path  
- Offline IndexedDB queue  
- Owner listen / download / delete  
- Background music live Supabase sync from the previous fix  

## How to test (mobile)
1. Use a clean Visitor profile / clear site data for the Visitor URL (so first-visit consent is empty).
2. Open Visitor → permission dialog should appear.
3. Tap **Allow microphone & start** → phone system mic prompt → Allow.
4. Speak while browsing sections; red mic indicator should show when recording.
5. In Owner → Voice Memories → new clips appear (after upload / refresh).
