> **Deprecated:** Oracle Cloud was cancelled as the deployment target. Use [Amvera deployment](../amvera/README.md) instead. This document is retained only as historical setup notes.

# Oracle Cloud deployment (single-owner Studio)

This deployment targets one persistent Ubuntu VM on Oracle Cloud Infrastructure (OCI), one Node.js application container and one SQLite database on a named Docker volume. It deliberately avoids Kubernetes, Redis, PostgreSQL and a distributed worker for a single personal user.

## Recommended OCI VM

Start with **VM.Standard.A1.Flex, 2 OCPUs and 12 GB RAM** if it is available in your tenancy's home region and is marked Always Free eligible. This is ARM64; the Studio Dockerfile uses the multi-architecture official Node image and CI builds the ARM64 image. If A1 capacity is unavailable, try another availability domain or choose a paid shape after checking the cost estimate.

Oracle's current Always Free documentation lists 1,500 OCPU-hours and 9,000 GB-hours per month for A1 (equivalent to 2 OCPUs and 12 GB), subject to home-region and capacity rules. It also lists 200 GB combined Always Free block-volume capacity and five volume backups. Check the OCI Console's Always Free Eligible label before creating resources. Oracle may reclaim idle Always Free compute instances.

Official references:
- Always Free resources: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- Launch a Linux instance: https://docs.oracle.com/en-us/iaas/Content/Compute/tutorials/first-linux-instance/overview.htm
- Docker Engine on Ubuntu: https://docs.docker.com/engine/install/ubuntu/

Use Ubuntu 24.04 LTS ARM64 (or the current OCI-supported Ubuntu LTS ARM64 image). Assign a reserved public IPv4 address if you plan to use a DNS name.

## OCI network and VM security

1. Create one Ubuntu ARM64 VM. Allocate 2 OCPUs / 12 GB RAM if using the Always Free A1 allocation. A 50 GB boot volume is a reasonable starting point; keep total boot + block volumes within the account's free allowance if cost is a concern.
2. Add an SSH ingress rule only from your own public IP (your.ip.address/32) on TCP 22. Do not open TCP 3000.
3. For private SSH-tunnel access, no public ingress rule for 80/443 is required. For optional public HTTPS, add TCP 80 and TCP 443 from the internet and point a DNS A record at the VM's reserved public IPv4.
4. In the Ubuntu host firewall, allow SSH. If using public HTTPS, allow 80/443. Do not allow 3000 from the internet.
5. Use SSH keys; disable password-based SSH after verifying key access. Keep Ubuntu and Docker Engine updated.

## Install Docker Engine

Run on the VM:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo docker run --rm hello-world
```

The Docker group grants root-equivalent host access. Only add your personal login user to it if you accept that trust boundary:

```bash
sudo usermod -aG docker "$USER"
```

Log out and back in, then verify docker compose version.

## Deploy the Studio

```bash
git clone https://github.com/chughuka-sudo/Motion.by.Huzeku.git
cd Motion.by.Huzeku
git checkout ai-studio/initial-platform
cd deploy/oracle
cp .env.example .env
```

Generate independent secrets and edit .env:

```bash
openssl rand -hex 32
openssl rand -base64 32
nano .env
```

- Put the first output in AUTH_SECRET (at least 32 characters).
- Put the second output in API_KEY_ENCRYPTION_KEY (exactly 32 random bytes, base64 encoded).
- Set your owner email and a unique password of at least 12 characters.
- Keep SANDBOX_ENABLED=false for the first deployment.
- Do not put IISHKO or Groq credentials into the Git repository. Enter them later in Studio Settings, where provider keys are encrypted in the database.

Build and start:

```bash
docker compose build --pull
docker compose up -d
docker compose ps
docker compose logs -f studio
```

The first start applies the Prisma schema and creates the initial owner account. The app is bound to host loopback only at 127.0.0.1:3000; the SQLite file is stored in the persistent Docker volume studio-data. The container restarts automatically after VM reboot.

## Private access (recommended for personal use)

From your own computer, create an SSH tunnel:

```bash
ssh -i ~/.ssh/your_oci_key -L 3000:127.0.0.1:3000 ubuntu@YOUR_VM_PUBLIC_IP
```

Keep that terminal open and browse to http://localhost:3000. Port 3000 is not publicly reachable. The browser-to-VM connection is carried inside SSH. If you want to access it from several personal devices without exposing the app publicly, use a private mesh VPN such as Tailscale and keep the app bound to loopback or a private interface.

## Optional public HTTPS

Use this only if you have a domain and intentionally want the login page reachable from the internet.

1. Point an A record such as studio.example.com to the VM's reserved public IPv4 address.
2. In OCI network security rules and Ubuntu UFW, allow TCP 80 and 443.
3. Set APP_DOMAIN=studio.example.com in .env.
4. Start the HTTPS profile:

```bash
docker compose --profile public-https up -d
docker compose logs -f caddy
```

Caddy obtains and renews TLS certificates automatically. The Studio container itself remains bound to loopback on the VM and is reached by Caddy over the internal Compose network. Do not publish port 3000 to the public internet.

## Backups and restore

Create an online-consistent SQLite backup:

```bash
sh backup.sh
```

Backups are written to deploy/oracle/backups/ and are excluded from Git. Copy them off the VM to another private storage location. Securely back up .env separately: encrypted provider credentials in SQLite cannot be decrypted without the original API_KEY_ENCRYPTION_KEY.

To restore a backup, first stop Studio, copy the backup into the container's data volume, restore ownership, then start it:

```bash
docker compose stop studio
docker compose cp ./backups/studio-YYYYMMDDTHHMMSSZ.db studio:/app/data/studio.db
docker compose exec -u root studio chown node:node /app/data/studio.db
docker compose start studio
docker compose logs -f studio
```

Keep more than one known-good backup. Test restore periodically.

## Update the application

```bash
cd ~/Motion.by.Huzeku
git fetch origin
git checkout ai-studio/initial-platform
git pull --ff-only
cd deploy/oracle
docker compose build --pull
docker compose up -d
docker compose ps
```

The database volume is not deleted by these commands. Do not run docker compose down -v unless you intentionally want to delete the persistent database and Caddy state.

## Sandbox security note

The code sandbox is disabled by default. The API launches Docker containers and needs access to a Docker daemon. Do not mount the host's /var/run/docker.sock into the Studio container: Docker socket access is effectively root access to the VM. Before enabling Sandbox on this personal deployment, configure a separate isolated Docker daemon/VM and explicitly review the security boundary. The Studio app should not be given the host Docker socket.

## Operational checks

- docker compose ps — container and health state.
- docker compose logs --tail=200 studio — app logs.
- curl -fsS http://127.0.0.1:3000/api/health — app/database readiness from the VM.
- docker system df — Docker disk use.
- df -h — disk capacity.

Provider usage is billed by IISHKO/Groq separately from OCI compute. Set provider-side spend limits where available and keep Studio budget hard-stop enabled. OCI Always Free eligibility does not make external AI API calls free.
