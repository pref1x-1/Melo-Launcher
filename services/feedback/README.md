# Melo feedback relay

Run Node.js 24 from the repository root with `node services/feedback/server.mjs`. Deploy behind HTTPS and set a 9 MiB proxy body limit and a per-IP rate limit for `POST /feedback`. The default listener is 127.0.0.1:8080. `HOST` and `PORT` override the listener, and `GET /healthz` is a readiness check.

Add `DISCORD_WEBHOOK_URL` in your host's encrypted secret manager. Use a staff channel with restricted access. Point `HYDRA_API_ORIGIN` at the trusted Hydra API if the default is unsuitable. The relay uses Hydra's profile endpoint to verify the access token, keeps reports in memory, and forwards only report contents to Discord. Disable request-header and body logging at the proxy and hosting platform. The relay has a per-account cooldown for a single process.

Build Melo with the public `MAIN_VITE_MELO_FEEDBACK_URL` set to your HTTPS /feedback endpoint. Verify a signed-in test report reaches Discord and a signed-out request is rejected before enabling the feature for users.
