#!/bin/bash
set -euo pipefail

# ─── Uniqentic Space — Deploy Script ────────────────────────────────
# Usage: ./deploy.sh [command]
# Commands: setup, deploy, migrate, logs, restart, stop

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
ENV_FILE="$PROJECT_DIR/.env"

command="${1:-deploy}"

check_env() {
    if [ ! -f "$ENV_FILE" ]; then
        echo "❌ No .env file found. Copy .env.example and fill in your values:"
        echo "   cp .env.example .env && nano .env"
        exit 1
    fi
    # Check for unchanged default passwords
    if grep -q "CHANGE_ME" "$ENV_FILE"; then
        echo "⚠️  Warning: .env still contains CHANGE_ME placeholders."
        echo "   Please update all secrets before deploying to production."
        echo ""
        read -p "Continue anyway? (y/N): " confirm
        [ "$confirm" = "y" ] || exit 1
    fi
}

case "$command" in
    setup)
        echo "🔧 Setting up Uniqentic Space on a fresh server..."
        echo ""
        echo "1. Installing Docker & Docker Compose..."
        if ! command -v docker &> /dev/null; then
            curl -fsSL https://get.docker.com | sh
            sudo usermod -aG docker $USER
            echo "   Docker installed. Log out and back in for group changes."
        else
            echo "   Docker already installed."
        fi

        echo ""
        echo "2. Creating .env file..."
        if [ ! -f "$ENV_FILE" ]; then
            cp "$PROJECT_DIR/.env.example" "$ENV_FILE"
            echo "   Created .env from .env.example. Edit it now:"
            echo "   nano $ENV_FILE"
        else
            echo "   .env already exists."
        fi

        echo ""
        echo "3. Setting up firewall (UFW)..."
        sudo ufw allow 80/tcp
        sudo ufw allow 443/tcp
        sudo ufw allow 22/tcp
        sudo ufw --force enable
        echo "   Ports 22, 80, 443 opened."

        echo ""
        echo "✅ Setup complete. Next steps:"
        echo "   1. Edit .env with your secrets: nano $ENV_FILE"
        echo "   2. Run: ./deploy.sh deploy"
        ;;

    deploy)
        check_env
        echo "🚀 Deploying Uniqentic Space..."
        cd "$PROJECT_DIR"

        # Pull latest code if this is a git repo
        if [ -d .git ]; then
            echo "   Pulling latest code..."
            git pull origin main || true
        fi

        echo "   Building containers..."
        docker compose build --parallel

        echo "   Starting services..."
        docker compose up -d

        echo "   Waiting for database..."
        sleep 5

        echo "   Running migrations..."
        docker compose exec backend npx prisma migrate deploy

        echo ""
        echo "✅ Deployed! Services running:"
        docker compose ps

        echo ""
        echo "🌐 Access the app at: http://localhost (or your domain)"
        echo "📊 API at: http://localhost/v1/"
        ;;

    migrate)
        check_env
        echo "📦 Running database migrations..."
        cd "$PROJECT_DIR"
        docker compose exec backend npx prisma migrate deploy
        echo "✅ Migrations complete."
        ;;

    seed)
        check_env
        echo "🌱 Seeding database with test data..."
        cd "$PROJECT_DIR"
        docker compose exec backend npm run seed
        echo "✅ Seed complete."
        ;;

    logs)
        cd "$PROJECT_DIR"
        docker compose logs -f --tail=100
        ;;

    restart)
        check_env
        echo "🔄 Restarting services..."
        cd "$PROJECT_DIR"
        docker compose restart
        echo "✅ Restarted."
        ;;

    stop)
        echo "⏹  Stopping services..."
        cd "$PROJECT_DIR"
        docker compose down
        echo "✅ Stopped."
        ;;

    rebuild)
        check_env
        echo "🔨 Rebuilding and redeploying..."
        cd "$PROJECT_DIR"
        docker compose down
        docker compose build --no-cache --parallel
        docker compose up -d
        sleep 5
        docker compose exec backend npx prisma migrate deploy
        echo "✅ Rebuilt and redeployed."
        ;;

    *)
        echo "Usage: ./deploy.sh [command]"
        echo ""
        echo "Commands:"
        echo "  setup     — First-time server setup (Docker, firewall, .env)"
        echo "  deploy    — Build and start all services"
        echo "  migrate   — Run database migrations"
        echo "  seed      — Seed database with test data"
        echo "  logs      — View live logs from all services"
        echo "  restart   — Restart all services"
        echo "  stop      — Stop all services"
        echo "  rebuild   — Full rebuild with no cache"
        ;;
esac
