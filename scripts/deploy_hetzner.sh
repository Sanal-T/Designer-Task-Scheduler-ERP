#!/bin/bash
# DesignerTaskHub - Automated 1-Click Hetzner Deployment Script

set -e

echo "🚀 Starting DesignerTaskHub 24/7 Deployment on Hetzner Server (167.233.203.66)..."

# Update package lists & install Node.js 20, Git, PM2, Nginx
sudo apt-get update -y
sudo apt-get install -y curl git nginx certbot python3-certbot-nginx

if ! command -v node &> /dev/null; then
    echo "Installing Node.js 20 LTS..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi

if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2 Process Manager globally..."
    sudo npm install -g pm2
fi

# Clone or pull latest code
TARGET_DIR="/var/www/designers-task-scheduler"
if [ -d "$TARGET_DIR" ]; then
    echo "Pulling latest code from GitHub repository..."
    cd "$TARGET_DIR"
    git pull origin main
else
    echo "Cloning repository from GitHub..."
    sudo git clone https://github.com/M-S-Arjun/Designers-Task-Scheduler.git "$TARGET_DIR"
    sudo chown -R $USER:$USER "$TARGET_DIR"
    cd "$TARGET_DIR"
fi

# Install dependencies and build client bundle
echo "Installing Node dependencies..."
npm install
npm run build --prefix client

# Configure .env file
echo "Configuring server/.env environment file..."
cat <<EOT > server/.env
PORT=5050
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=interext.tech@gmail.com
SMTP_PASS=jiiozgwaesrvmkrv
EOT

# Start or restart application using PM2
echo "Starting DesignerTaskHub 24/7 PM2 background process..."
pm2 delete designer-task-hub || true
pm2 start server/index.js --name "designer-task-hub"
pm2 save
pm2 startup | tail -n 1 | bash || true

echo "✅ DesignerTaskHub is live on http://167.233.203.66:5050!"
