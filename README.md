# RepClub

Private fitness tracker for four people. Install from the hosted URL using Add to Home Screen on iPhone or Install in Chrome on Android. Internet access is required. Each signed-in account can register one avatar. In My split, edit the starter schedule and save each day. Check in or log a workout for streak credit. The crew sees activity dates and posts. Individual plans and lifting history remain separate. A new challenge runs from the first through seventh of every month.

## Source and testing

Use Node 24. Run `node build.mjs` then `node test.mjs`. The dependency-free build embeds the assets into a Worker. Tests use temporary in-memory SQLite and a mock file store. They never touch live data.

## Hosting

Designed for a private OpenAI Site with a four-person viewer list including the owner, a D1 binding DB and an R2 binding BUCKET. Migrations live under drizzle. Deploy only behind the trusted Sites authentication gateway that sets oai-authenticated-user-id. Never serve the Worker directly where clients can supply that header. The manifest identifies this Site. For another project, configure its own private access list and project ID before publishing. Removing a viewer does not erase prior posts or free a slot.

Icons by Lucide. Avatar artwork by Pablo Stanley via DiceBear Avataaars. Fonts are Manrope and Barlow Condensed via Fontsource.
