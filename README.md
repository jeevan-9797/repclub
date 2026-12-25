# RepClub

Private four-person fitness tracker hosted on Vercel. Open your individual link in Safari or Chrome. Choose Add to Home Screen to install. If the app opens on the sign-in screen, paste your same personal link. Internet access is required.

Each private link grants full access to one account. Share only with the designated person. Signing out clears the cookie on that browser. To revoke a link, replace its hash in the private store using a conditional write. Never commit links, credentials or member data.

## Development

Use Node 24 or newer. Run npm ci, npm run build and npm test. The tests use a synthetic four-member group and no network.

Vercel serves public/ and api/index.js. The production project requires private Vercel Blob with its read/write token. The state file club/state.json contains users, entries, a numeric seq and keys (four SHA-256 hex digests of independent random 32-byte hex invitation strings, indexed by slot minus one). The link fragment format is #join=<invitation>. The browser exchanges it for a secure HTTP-only cookie. A new deployment to a different store requires separate provisioning of that file. Writes use ETag preconditions to avoid concurrent data loss. Media uploads and downloads use short-lived signed URLs. No service worker caches personal data.

This is a one-time migration. The earlier OpenAI Sites version is retained in Git history at f5efccd. It uses a separate database and different authentication.

Icons by Lucide. Avatar artwork by Pablo Stanley via DiceBear Avataaars. Fonts are Manrope and Barlow Condensed via Fontsource.
