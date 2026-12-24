# For Sathya

A seven-round, asynchronous family game. Guests submit at the invitation URL. In the private game, Sathya guesses one writer per round. Movies and food earn 3 for an accepted unique pick, 1 each for a shared pick, or 0 for a ruled-out answer.

## Play locally

Use Node 24 and run npm ci. Create .dev.vars with distinct HOST_CODE and RESULTS_CODE values. Run npm run db:local and npm run dev. Open the local Wrangler URL. Use its Host and Results links to rehearse. Local test entries stay on this machine. Run npm test to exercise all seven rounds and the access rules.

## Host one game

The deployed invitation is https://razor56.github.io/sathya/. Guests supply a name and all seven answers. Open #host with the host code to close entries and draw seven clues. Save each guess before adjusting scores. Give equal picks the same scoring group and uncheck clear misses. The final button releases the results. Share #results and the separate results passcode after finishing.

## Deploy

Publish the repository's Pages source with GitHub Actions. The workflow publishes only the site directory. Until WORKER_ORIGIN is configured, the invitation shows a setup message.

1. Authenticate Wrangler to the intended Cloudflare account. Create a dedicated D1 database named sathya-game. Copy wrangler.jsonc to wrangler.production.json and replace its local database_id with the new database UUID.
2. Apply worker/schema.sql with wrangler d1 execute sathya-game --remote --file worker/schema.sql --config wrangler.production.json.
3. Create an ignored private/codes.json with separate random HOST_CODE and RESULTS_CODE strings. Deploy with wrangler deploy --config wrangler.production.json --secrets-file private/codes.json. Keep both codes private. Use the host code only on the private screen.
4. Set the GitHub repository Actions variable WORKER_ORIGIN to the deployed HTTPS Worker origin and run the Publish game workflow. Verify the results page is locked during collection. Use a separate local database for rehearsals.
