# Deploying Uniqentic Space to uniqentic.space (Oracle Cloud Always-Free)

## Part 1 — Create the VM (Oracle Cloud Console, in your browser)

1. Log into https://cloud.oracle.com
2. Left menu → **Compute** → **Instances** → **Create Instance**
3. Name: `uniqentic-space`
4. **Image and shape** → Edit:
   - Image: **Ubuntu 22.04**
   - Shape: click **Change Shape** → **Ampere** → **VM.Standard.A1.Flex** → set **2 OCPUs / 12 GB RAM** (stays inside the Always Free allowance of 4 OCPU/24GB total — leaves room to grow later)
5. **Add SSH keys**: choose "Generate a key pair for me" and **download both keys** — you need the private key to connect.
6. **Networking**: leave the default VCN, keep **"Assign a public IPv4 address"** checked.
7. Click **Create**. Once the instance state is **Running**, copy its **Public IP address** from the instance detail page.

### Open the firewall (Oracle Security List)
On the instance detail page → subnet link → **Security Lists** → default security list → **Add Ingress Rules**. Add two rules (Source CIDR `0.0.0.0/0`, protocol TCP):
- Destination Port `80`
- Destination Port `443`

(Port 22/SSH is already open by default.)

## Part 2 — Point uniqentic.space at the VM (Hostinger DNS)

1. Hostinger → **Domains** → `uniqentic.space` → **DNS / Nameservers** → **Manage DNS records**
2. Remove any default A/CNAME records on `@` and `www`, then add:

   | Type | Name | Value | TTL |
   |---|---|---|---|
   | A | `@` | `<your VM public IP>` | 3600 |
   | A | `www` | `<your VM public IP>` | 3600 |

3. Wait for propagation, check with `dig +short uniqentic.space` until it returns your VM's IP.

## Part 3 — Connect and prepare the server

```bash
chmod 600 ~/Downloads/ssh-key-*.key
ssh -i ~/Downloads/ssh-key-*.key ubuntu@<your VM public IP>
```

On the VM:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git iptables-persistent

# Docker + Compose plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker

# Oracle's Ubuntu image firewalls with iptables directly (not ufw) —
# open 80/443 there in addition to the Security List rule above.
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## Part 4 — Get the code and configure secrets

```bash
git clone https://github.com/uniqentic/uniqentic-space.git
cd uniqentic-space
cp .env.example .env
```

Generate strong secrets:

```bash
openssl rand -hex 32       # → JWT_SECRET
openssl rand -hex 32       # → CREDENTIAL_ENCRYPTION_KEY
openssl rand -base64 24    # → POSTGRES_PASSWORD
openssl rand -base64 24    # → REDIS_PASSWORD
```

Edit `.env` (`nano .env`) and fill in:
- `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `JWT_SECRET`, `CREDENTIAL_ENCRYPTION_KEY` — the values just generated
- `OTP_SMTP_PASSWORD` — the real password for `noreply@uniqentic.space`
- Leave `CORS_ORIGIN`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` as `https://uniqentic.space` (already correct in the template)

## Part 5 — First boot (HTTP only, to obtain the SSL certificate)

```bash
docker compose up -d --build postgres redis backend frontend nginx
docker compose ps   # everything should show "Up" / "healthy"
```

Visit `http://uniqentic.space` — the app should load over plain HTTP. If not:
```bash
docker compose logs backend --tail=50
docker compose logs nginx --tail=50
```

## Part 6 — Get a real SSL certificate (Let's Encrypt)

```bash
docker compose run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d uniqentic.space -d www.uniqentic.space \
  --email you@uniqentic.com --agree-tos --no-eff-email
```

Then switch nginx to the HTTPS config and reload:

```bash
cp nginx/nginx.https.conf nginx/nginx.conf
docker compose restart nginx
```

Visit `https://uniqentic.space` — it should load over HTTPS with a valid padlock.

### Auto-renew the certificate
Certs expire every 90 days:
```bash
( crontab -l 2>/dev/null; echo "0 3 * * * cd ~/uniqentic-space && docker compose run --rm certbot renew --webroot -w /var/www/certbot && docker compose restart nginx" ) | crontab -
```

## Part 7 — Verify every feature end-to-end

1. **Signup + OTP**: sign up at `https://uniqentic.space/signup` → confirm the 6-digit code arrives within ~30s → confirm it logs you in.
2. **2FA**: Settings → Security → enable 2FA → log out → log back in → confirm a login code is required and emailed.
3. **Add a mailbox**: connect one real mailbox and confirm INBOX/Sent sync.
4. **Compose + attach**: send yourself a test email with an attachment; confirm it arrives intact.
5. **Reply threading**: reply from the other side; confirm it threads instead of appearing as a new conversation.
6. **Save draft**: start a compose, save as draft, reopen it from Drafts.
7. **Labels**: add a label to a thread.
8. **API key**: Settings → API Keys → copy the base URL shown, test:
   ```bash
   curl -H "x-api-key: <your key>" https://uniqentic.space/v1/mailboxes
   ```

## Ongoing maintenance
- **Deploy an update**: `git pull && docker compose up -d --build` (or `./deploy.sh deploy`, which does the same plus runs migrations)
- **DB backup**: `docker compose exec postgres pg_dump -U uniqentic uniqentic_space > backup-$(date +%F).sql` — copy this off the VM regularly (e.g. to your own machine or object storage); a backup that only lives on the same disk as the database doesn't protect against disk failure.
- **Logs**: `docker compose logs -f backend` / `frontend` / `nginx`
- **OS security updates**: `sudo apt update && sudo apt upgrade -y` monthly; `sudo reboot` if a kernel update was applied

## Architecture

```
┌─────────────────────────────────────────────┐
│         Nginx (Port 80 → 443 redirect)       │
│           Reverse Proxy + Let's Encrypt      │
├──────────────┬───────────────────────────────┤
│   / → Next.js Frontend (Port 3000)           │
│   /v1/ → NestJS Backend (Port 4000)          │
│   /v1/stream → WebSocket Gateway             │
├──────────────┴───────────────────────────────┤
│  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │PostgreSQL│  │  Redis   │  │ IMAP Sync  │ │
│  │  (Data)  │  │ (Queue)  │  │  Workers   │ │
│  └──────────┘  └──────────┘  └────────────┘ │
└───────────────────────────────────────────────┘
```

## Security checklist (already in place)
- Mailbox credentials encrypted at rest (AES-256-GCM)
- API keys stored as bcrypt hashes only, never returned after creation
- JWT auth + server-side session invalidation on logout
- Rate limiting via NestJS Throttler (per-route, doesn't block normal traffic)
- CORS restricted to `CORS_ORIGIN`
- Signup email verification + optional email-based 2FA
- Postgres/Redis/backend/frontend ports bound to `127.0.0.1` only — not reachable from the internet, only via nginx
