# AZi Gaop

AZi Gaop is a focused private-messaging web app. Its visual language is inspired by the AZi virtual project: pearl-grey daylight surfaces, smoky-navy night mode, restrained steel-blue accents, soft borders and compact controls. It is a separate communication experience, not a copy of the AZi social feed.

## Implemented in the current web build
- Responsive RTL messaging interface.
- Shared Supabase email/phone authentication flow (phone verification depends on SMS provider configuration).
- Direct conversation lookup and creation through the configured Supabase RPC.
- Conversation and text-message reads/writes with realtime updates.
- Private image, video, audio and document uploads to the `aziwish-private-media` bucket.
- Storage access restricted by Supabase RLS to authenticated members of each conversation; media is displayed through short-lived signed URLs.
- Image, video and document attachments are configured to expire after 12 hours in metadata; actual object cleanup depends on the configured expiry job.
- Browser microphone recording and upload of the recorded audio as a private voice attachment.
- Location-link preparation through browser geolocation; the user must press Send to share the link.
- AZi-inspired pearl light theme by default and smoky-navy dark theme.

## Not yet live / limitations
- Audio/video calls: controls are placeholders until a secure LiveKit token endpoint and call signaling are deployed.
- Voice-message playback is counted by the server; after the third play, the metadata schedules expiry in two minutes.
- Automatic deletion of expired Storage objects still requires a scheduled cleanup process; metadata expiry alone does not remove the binary object.
- End-to-end encryption and push notifications are not implemented.
- Test with two separate accounts before treating the app as production-ready.

## Deployment
The current app is served from `/Azi-wish/gaop/` in the AZi Wish repository. A successful UI deployment does not by itself verify every permission or cross-device workflow.


## تماس صوتی و تصویری LiveKit
- تماس با جدول `gaop_calls` و Realtime انجام می‌شود.
- تابع `gaop-call-token` فقط برای اعضای تماس و پس از پذیرش تماس توکن صادر می‌کند.
- کلیدهای `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` باید فقط در Supabase Edge Function Secrets باشند؛ هرگز در مرورگر یا GitHub قرار نگیرند.
- تماس واقعی هنوز به آزمایش دو حساب/دو دستگاه و تأیید دسترسی میکروفون/دوربین نیاز دارد.
