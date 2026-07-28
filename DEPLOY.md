# Uniqentic Space — Deployment Guide

## Quick Start (Local Testing with Docker)

```bash
# 1. Copy environment file
cp .env.example .env

# 2. Start all services
docker compose up -d

# 3. Run migrations + seed
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run seed

# 4. Open the app
open http://localhost
# Login: alex@uniqentic.com / demo1234
```

## DigitalOcean Deployment (Production)

### Step 1: Create a Droplet

```bash
# Recommended: $24/mo Droplet (4GB RAM, 2 vCPU)
# Ubuntu 22.04 LTS
# Region: Choose closest to your users

# SSH into your new server
ssh root@YOUR_SERVER_IP
```

### Step 2: Server Setup

```bash
# Clone the repo
git clone https://github.com/YOUR-org/uniqentic-space.git /opt/uniqentic-space
cd /opt/uniqentic-space

# Run the setup script
./deploy.sh setup
```

This script:
- Installs Docker & Docker Compose
- Creates `.env` from `.env.example`
- Configures UFW firewall (ports 22, 80, 443)

### Step 3: Configure Secrets

```bash
nano .env
```

**CRITICAL — Change ALL these values:**
- `POSTGRES_PASSWORD` — strong 16+ char password
- `REDIS_PASSWORD` — different strong password
- `JWT_SECRET` — random 64+ char string (`openssl rand -base64 48`)
- `ENCRYPTION_KEY` — exactly 32 chars (`openssl rand -hex 16`)
- `SERVER_NAME` — your domain (e.g. `app.uniqenticspace.com`)
- `CORS_ORIGIN` — your domain URLs
- `NEXT_PUBLIC_API_URL` — your API URL
- SMTP credentials — for sending invitation emails

### Step 4: Deploy

```bash
./deploy.sh deploy
```

### Step 5: SSL Certificate (Let's Encrypt)

```bash
# Install certbot
apt install certbot

# Get certificate
certbot certonly --standalone -d app.uniqenticspace.com -d api.uniqenticspace.com

# Copy certs to nginx directory
cp /etc/letsencrypt/live/app.uniqenticspace.com/fullchain.pem nginx/ssl/
cp /etc/letsencrypt/live/app.uniqenticspace.com/privkey.pem nginx/ssl/

# Uncomment SSL lines in nginx/nginx.conf
nano nginx/nginx.conf

# Restart nginx
docker compose restart nginx

# Set up auto-renewal
echo "0 0 * * * certbot renew --quiet && cp /etc/letsencrypt/live/app.uniqenticspace.com/*.pem /opt/uniqentic-space/nginx/ssl/ && docker compose restart nginx" | crontab -
```

### Step 6: Seed & Test

```bash
# Seed the database
./deploy.sh seed

# Check everything is running
./deploy.sh logs
```

## Database Management

### Migrations (after schema changes)

```bash
# Generate a new migration
cd server
npx prisma migrate dev --name your_migration_name

# Apply migrations on server
./deploy.sh migrate
```

### Backup

```bash
# Manual backup
docker compose exec postgres pg_dump -U uniqentic uniqentic_space > backup.sql

# Scheduled daily backups (add to crontab)
echo "0 2 * * * docker compose -f /opt/uniqentic-space/docker-compose.yml exec -T postgres pg_dump -U uniqentic uniqentic_space | gzip > /opt/uniqentic-space/backups/db-$(date +\%Y\%m\%d).sql.gz" | crontab -
```

### Restore

```bash
gunzip backup.sql.gz
docker compose exec -T postgres psql -U uniqentic uniqentic_space < backup.sql
```

## Architecture Overview

```
┌─────────────────────────────────────────────┐
│              Nginx (Port 80/443)             │
│           Reverse Proxy + SSL                │
├──────────────┬──────────────────────────────┤
│   / → Next.js Frontend (Port 3000)          │
│   /v1/ → NestJS Backend (Port 4000)         │
│   /v1/stream → WebSocket Gateway            │
├──────────────┴──────────────────────────────┤
│                                             │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐ │
│  │PostgreSQL│  │  Redis   │  │ IMAP Sync │ │
│  │  (Data)  │  │ (Queue)  │  │  Workers  │ │
│  └──────────┘  └──────────┘  └───────────┘ │
└─────────────────────────────────────────────┘
```

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | /v1/auth/signup | Create account + org |
| POST | /v1/auth/login | Login, get JWT |
| POST | /v1/auth/invite | Invite team member |
| GET | /v1/auth/me | Current user profile |
| POST | /v1/mailboxes | Add mailbox |
| GET | /v1/mailboxes | List mailboxes |
| POST | /v1/mailboxes/:id/test | Test IMAP/SMTP connection |
| POST | /v1/mailboxes/bulk-import | Bulk XLSX import |
| GET | /v1/mailboxes/:id/messages | List messages |
| POST | /v1/messages/send | Send email |
| GET | /v1/messages/search | Cross-mailbox search |
| GET | /v1/team/members | List team members |
| PATCH | /v1/team/members/:id/role | Change role |
| POST | /v1/api-keys | Generate scoped key |
| DELETE | /v1/api-keys/:id | Revoke key |
| WS | /v1/stream | Real-time events |

## Security Checklist

- ✅ Mailbox credentials encrypted (AES-256-GCM)
- ✅ API keys stored as bcrypt hashes only
- ✅ JWT auth on all endpoints
- ✅ Role-based access control (Owner/Admin/Member/Viewer)
- ✅ Rate limiting via Nginx + NestJS Throttler
- ✅ CORS configured per environment
- ✅ Audit logging on all sensitive actions
- ✅ Bulk import files encrypted + auto-deleted
- ✅ TLS on IMAP/SMTP by default
- ✅ 2FA support in user model
- ✅ Session management with token invalidation
