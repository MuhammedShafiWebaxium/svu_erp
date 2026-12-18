# SVU ERP

The existing ERP uses Neon PostgreSQL. Start with a new Neon database and a private Neon Object Storage bucket. Setup creates an empty schema; it does not read, import, or delete the former MongoDB database.

1. Run `npm ci` using Node.js 22.12 or newer.
2. Copy `.env.example` to `.env`. Set `DATABASE_URL` to the Neon connection string with TLS enabled. For uploads, fill in the branch S3 endpoint, region, bucket name, and a scoped credential with both `storage:read` and `storage:write`. See [Neon Object Storage](https://neon.com/docs/storage/get-started).
3. Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, then run `npm run db:seed-admin`. This applies migrations and adds the account if it does not exist. It never resets an existing account. Remove the seed variables afterwards. For later schema changes, use `npm run db:migrate`.
4. Run `npm run dev` and visit `/admin/login`. Students can sign in after staff admit them from Pre Admission.

For DigitalOcean, use `npm run build` as the build command and `npm start` as the run command. The Node server serves the frontend and API on the same origin, using the platform's `PORT`. Use HTTPS in production. Run the migration as a release step before starting a new build of the app.

Mail uses the [Nodemailer Gmail service](https://nodemailer.com/guides/using-gmail). Set `GMAIL_USER` to the sending account and `GMAIL_APP_PASSWORD` to its Google App Password. Run `npm run mail:check` to verify the connection and authentication without sending, or `npm run mail:test -- recipient@example.com` to send a test. Direct Gmail SMTP requires a host that allows outbound SMTP; [DigitalOcean Droplets block these ports](https://docs.digitalocean.com/support/why-is-smtp-blocked/).

The authenticated `/api/files` endpoint accepts JSON with `name`, `contentType`, and `base64` for files up to 3 MB. `GET /api/files?id=…` returns a short-lived download URL to the uploader or an admin. This is the storage foundation for future upload screens.

The prior audit under `docs/audit` describes the legacy implementation.
