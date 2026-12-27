# RepClub

**Log workout** and **My progress** show optional weight suggestions based on the member's own logs and current targets. The progression rule compares two recent sessions on different dates, at the same weight, with every planned set completed and two additional reps on the final set. Increases are capped at 5%. If the suggested increment is unavailable, repeat the current load. A shortfall can prompt a lighter suggestion. First sessions, mixed loads, assisted lifts, timed exercises, bodyweight sets and long breaks do not get automatic increases.

These are app heuristics for healthy adults. RepClub cannot assess technique, effort, pain, recovery or equipment differences. Keep the same weight convention for each lift. **Use** changes only the editable weight in that row. Progress and leaderboards still use only saved workouts.

**Exercises → Build split → My goal** offers Muscle gain, Fat loss and Strength. These are editable templates for adults. Strength puts main lifts first. The suggested fat-loss week includes a removable walk. Timed movements use seconds per set. **My split → Change goal** keeps the current exercises and regenerates targets when you choose a different goal. Review the new targets before saving. Goals and target numbers are visible only to their owner. Crew members can see the exercise names and session titles.

Log workout shows the plan alongside the last logged performance. Only the values you submit in the workout log count toward progress.

**Exercises → Build split** opens a private draft. Start with a blank week, adjust your current plan or select training days, equipment and a routine for a suggested week. Automatic selection uses full body for 1–3 days, upper/lower for 4, a hybrid for 5 and push/pull/legs for 6–7. Review the draft and choose **Save my week** to replace your own split. Use **+ Split** beside an exercise to add it to a day in your current plan.

Browse Exercises by body part or search by muscle. **Watch form** opens a YouTube demonstration in a separate tab. Custom movements use **Search YouTube** instead. The links are also available in the workout log and split builder.

**Progress → Crew comparison → Overall** ranks members by the average percentage change across their qualifying exercises in the selected period. Each exercise counts once, including negative or unchanged results. The score compares first and latest daily bests using kg for weighted exercises, reps for exercises logged entirely at 0 kg, and minutes for timed activities. Exercises need two logged days and a positive starting value. Tap a name to see the exact exercises included. Members may have different exercise counts and selections.

**My progress** compares your latest session with the previous one and shows your personal best and five most recent sessions. Each session uses the heaviest single set with reps breaking ties, the most reps for bodyweight exercises or the longest timed entry.

Progress shows a weekly crew comparison for workout count, strength sets, timed minutes and active days. Choose **By exercise** to see daily bests over 30 days, 90 days or all time. Tap a date to compare each member's heaviest set, highest-rep set or longest timed entry. Each weight and rep count comes from the same set. Days without entries have no points. The table below the graph always shows all-time bests and latest sets. Full workout logs remain private.

The change below each graph compares each member’s first and latest daily best within the selected range. It follows the graph metric (kg, reps or minutes). Percentage change divides the difference by the starting value. A zero starting value shows only the absolute change. Two logged days are needed.

The leaderboard ranks each member's highest single result in the selected period and their percentage change separately. Select Weight for the heaviest lift, Reps for the most reps or a timed exercise for the longest time. Equal displayed scores share a rank. The improvement winner is highlighted only for a positive change.

Use Unsend beside your own message and confirm to remove it from the conversation for everyone. This cannot recall a notification already delivered.

## Crew challenges

Open **Challenges** and choose **Create challenge**. Any member can set a title, daily goal and start date. The crew shares two slots per start month. Each challenge lasts seven days, including days that fall in the following month. Only the creator can edit or remove it while it has no check-ins.

Check in from Challenges or select an active challenge when posting in Crew feed. Each member earns one credit per challenge per day. Deleting the post also removes that credit.

## Installation

Enable phone notifications using the bell on each device. New challenges alert all subscribed members, including the creator. Vercel Cron calls `/api/challenge-reminders` daily during the 13:00 UTC hour (6:30–7:30 PM IST). Set a private `CRON_SECRET` in production before deployment. One reminder covers all outstanding challenge check-ins for that day in India.

Private four-person fitness tracker hosted on Vercel. Open your individual link in Safari or Chrome. Choose Add to Home Screen to install. If the app opens on the sign-in screen, paste your same personal link. Internet access is required.

Each private link grants full access to one account. Share only with the designated person. Signing out clears the cookie on that browser. To revoke a link, replace its hash in the private store using a conditional write. Never commit links, credentials or member data.

## Development

Use Node 24 or newer. Run npm ci, npm run build and npm test. The tests use a synthetic four-member group and no network.

Vercel serves public/ and api/index.js. The production project requires private Vercel Blob with its read/write token. The state file club/state.json contains users, entries, a numeric seq and keys (four SHA-256 hex digests of independent random 32-byte hex invitation strings, indexed by slot minus one). The link fragment format is #join=<invitation>. The browser exchanges it for a secure HTTP-only cookie. A new deployment to a different store requires separate provisioning of that file. Writes use ETag preconditions to avoid concurrent data loss. Media uploads and downloads use short-lived signed URLs. No service worker caches personal data.

This is a one-time migration. The earlier OpenAI Sites version is retained in Git history at f5efccd. It uses a separate database and different authentication.

Icons by Lucide. Avatar artwork by Pablo Stanley via DiceBear Avataaars. Fonts are Manrope and Barlow Condensed via Fontsource.

## Crew features

Choose a preset avatar or upload a photo from your profile. Photos are cropped to 448 pixels square before upload to private storage. All members see the resulting avatar. The Spotify shortcut saves only your playlist ID, strips sharing parameters and opens Spotify separately. It does not request Spotify account access.

Open Chat and select the whole crew or one member. While visible, Chat listens for server-sent events. A successful message write wakes relevant listeners on the same instance. Other instances reconcile using conditional reads of the private state every 1.8 seconds. Connections renew after 50 seconds. The browser checks every four seconds while reconnecting. Active chats consume Vercel function time and Blob operations. Unread indicators are per browser. The server checks membership before returning direct conversations. Messages are stored in the private state file without end-to-end encryption. Treat everyone with production code or storage access as trusted.

## Phone notifications

Tap the bell on each device, enable notifications, allow the system prompt and use the test button. On iPhone or iPad, add the app to the Home Screen in Safari first, then launch it from there. The app requires internet access. Direct messages notify the recipient. Group messages and shared progress posts notify the other members. Check-ins, workouts and private logs do not trigger alerts. Delivery depends on browser and OS notification settings.

The first authenticated notification setup generates a VAPID key pair in private Blob storage at club/webpush.json. Preserve this key pair across deployments. Only the public key goes to clients. Subscriptions are private, capped at six per member and removed on opt-out or expired push responses. Notifications contain navigation metadata without private text or photos. The service worker does not cache account data.

## Settings and crew sharing

Open the gear on mobile or Settings on desktop. System follows the device color scheme. Light and Dark override it on that device. Use My split to browse weekly exercise lists. Other members can read a split but cannot edit it or see private workout logs. Replies are visible under each post to the whole crew. Authors may delete their own replies and removing a post removes its replies. Browser Back returns from sections to Dashboard before leaving RepClub.

State reads request identity encoding. Keep this setting when updating Blob integration so the strong storage version remains valid for conditional writes. Photos use authenticated same-origin transfers and are displayed with a preset fallback.
