# Huzeku AI Studio on Amvera

This is the deployment path for one personal Studio owner. The repository-root `Dockerfile` builds the Next.js application from `studio/`. The root `amvera.yaml` tells Amvera to run one Docker container, expose port 3000 and mount its persistent Data storage at `/data`.

## Platform-specific decisions

- Amvera supports a classic Dockerfile build but does **not** support Docker Compose. This deployment uses one container; there is no Compose stack.
- The SQLite database is stored at `/data/studio.db`. Do not move runtime data to `/app`: build artifacts can be replaced during a restart or rebuild.
- Keep the application at exactly one replica. SQLite is a single-instance database and this setup is not designed for concurrent app replicas.
- Sandbox remains disabled. Do not attempt to mount a Docker socket or assume the app container can launch sibling containers.
- The app listens on port 3000; `amvera.yaml` declares `run.containerPort: 3000`.

Official Amvera references:
- Docker deployment and supported configuration: https://docs.amvera.ru/applications/configuration/docker.html
- Persistent storage paths: https://docs.amvera.ru/applications/storage.html
- Next.js + SQLite example: https://docs.amvera.ru/general/examples/demos/nodejs-nextjs.html
- Variables and secrets: https://docs.amvera.ru/applications/configuration/variables.html
- Quick start: https://docs.amvera.ru/applications/quick-start.html

## 1. Create the Amvera project

1. Sign in to https://cloud.amvera.ru/.
2. Create a project of type **Application** (not a managed database).
3. Choose a region and plan appropriate for your expected use.
4. Connect the GitHub repository `chughuka-sudo/Motion.by.Huzeku` and select branch `ai-studio/initial-platform`. Alternatively, use Amvera's supported Git workflow to deliver that branch to the project repository.
5. Ensure the repository root is the project source directory. The files `Dockerfile`, `amvera.yaml` and `.dockerignore` must be at that root.
6. Do not create a separate PostgreSQL/Redis service for this single-owner SQLite deployment.

## 2. Add runtime secrets before the first launch

Open the project's **Variables** section. Create the following values as Amvera **secrets** where supported, not as ordinary plain-text variables:

| Name | Value |
|---|---|
| `AUTH_SECRET` | Unique random string, at least 32 characters |
| `API_KEY_ENCRYPTION_KEY` | 32 random bytes encoded as base64 |
| `ADMIN_EMAIL` | Your owner email |
| `ADMIN_PASSWORD` | Unique password, at least 12 characters |

Generate the two cryptographic values on your own computer:

```bash
openssl rand -hex 32
openssl rand -base64 32
```

Use the first value for `AUTH_SECRET` and the second for `API_KEY_ENCRYPTION_KEY`. Keep a secure offline copy of the encryption key. If it is lost, encrypted IISHKO/Groq keys already stored in SQLite cannot be decrypted.

Also add these ordinary runtime variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | `file:/data/studio.db` |
| `SANDBOX_ENABLED` | `false` |
| `IISHKO_BASE_URL` | `https://api.iishko.com/v1` |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` |
| `APP_URL` | The HTTPS URL assigned to this Amvera application |
| `LOG_LEVEL` | `info` |

You can omit `GROQ_API_KEY` at first and add provider credentials later in Studio Settings. Do not put real secrets into Git, this README, or chat messages.

Amvera documents that environment variables are not available during the image build and that a container restart is needed for changed variables to take effect. The Dockerfile uses build-only placeholder values solely for Next.js compilation; they are not production credentials.

The template is also available at [deploy/amvera/.env.example](.env.example). It is a reference list only: Amvera does not automatically read that file as runtime configuration.

## 3. Build and start

1. Confirm the root `amvera.yaml` is visible in the project's Code/repository view.
2. Confirm the application has one desired replica.
3. Start a build from the Amvera project interface (or push the configured branch if automatic Git deployment is enabled).
4. Watch both the build log and application log. The first runtime start runs Prisma schema synchronization and seeds the owner account using `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
5. Wait until Amvera reports the application as running.
6. Open the assigned HTTPS domain and sign in with the owner credentials.

The health endpoint is `/api/health`. It checks the application and database connection. A successful response should report an `ok` status.

## 4. Database persistence and backups

Amvera mounts persistent Data storage at `/data`; the deployment config explicitly selects that path. The Prisma database URL must remain `file:/data/studio.db`.

Amvera's documentation describes automatic daily backups of Data with up to two retained backups. It also notes that these are physical file copies and are not SQLite Backup API-consistent snapshots. Treat platform backups as an additional recovery layer, not as the only backup.

For a stronger backup routine:
1. Periodically stop the application from the Amvera project interface.
2. Download the Data directory from the project's Repository → Data section.
3. Store the downloaded archive in a private location outside Amvera.
4. Start the application again.
5. Test restore periodically on a separate test project before relying on a backup.

The Data browser becomes available only after the app has successfully deployed at least once. Keep the original `API_KEY_ENCRYPTION_KEY` alongside the encrypted database backup in a separate secure password manager or secret store.

## 5. Updates

Push changes to the configured branch. Amvera will build the repository-root Dockerfile and roll out the resulting image according to the project's deployment settings. The SQLite database remains under `/data` and is not part of the image.

Before enabling deployment features that may temporarily run two app containers at once, confirm with Amvera support how they handle a shared persistent volume. This project assumes one active application instance against one SQLite database.

## 6. Operational limitations

- No Docker Compose, Redis, external worker, or managed PostgreSQL is required for the current personal deployment.
- Workflow execution remains synchronous within the Next.js request; this deployment does not add a durable worker queue.
- SQLite is intended for one app instance. Do not increase replicas or deploy the same database to multiple app containers.
- Sandbox is intentionally disabled.
- IISHKO/Groq API usage is billed by those providers separately from Amvera hosting. Configure provider spend limits where available and retain the Studio hard budget stop.

## Troubleshooting

- **Build cannot find package.json:** check that the Amvera project source is the repository root and the configured Dockerfile is the root `Dockerfile`, not `studio/Dockerfile`.
- **Application returns 502/503:** inspect the application log and verify `run.containerPort: 3000` in the root `amvera.yaml`.
- **SQLite is read-only or data disappears:** verify `DATABASE_URL=file:/data/studio.db` and `run.persistenceMount: /data`; never write the database under `/app`.
- **Owner account is not created:** verify `ADMIN_EMAIL` and `ADMIN_PASSWORD` exist in runtime Variables/Secrets, then restart the container.
- **Login/session or provider credentials fail after restart:** verify that `AUTH_SECRET` and `API_KEY_ENCRYPTION_KEY` have not changed.
- **Need help diagnosing a failed build:** share the relevant non-secret build/application log excerpt. Never share passwords, provider keys, session cookies, or the encryption key.
