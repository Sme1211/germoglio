#!/usr/bin/env bash
# Installa o aggiorna il server facoltativo di Germoglio. Da lanciare come root su una macchina con Debian 13 (o un suo container), nella rete di casa.
# I dati stanno in /var/lib/germoglio e non vengono mai toccati dagli aggiornamenti.
set -euo pipefail

RAMO="${RAMO:-main}"
REPO="${REPO:-https://github.com/Sme1211/germoglio.git}"
CODICE=/opt/germoglio
DATI=/var/lib/germoglio

[ "$(id -u)" = 0 ] || { echo "Va lanciato come root."; exit 1; }
if [ -e /etc/pve ] || command -v pveversion >/dev/null; then
  echo "Questo sembra un host Proxmox: il server va in un container o in una macchina sua."; exit 1
fi

apt-get update -qq
apt-get install -y -qq git ca-certificates curl nodejs >/dev/null
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' \
  || { echo "Serve Node.js 20 o più recente, trovato $(node -v)."; exit 1; }

id germoglio >/dev/null 2>&1 || useradd --system --home-dir "$DATI" --shell /usr/sbin/nologin germoglio
install -d -o germoglio -g germoglio -m 700 "$DATI"

if [ -d "$CODICE/.git" ]; then
  git -C "$CODICE" remote set-url origin "$REPO"
  git -C "$CODICE" fetch -q --depth 1 origin "$RAMO"
  git -C "$CODICE" checkout -q --detach FETCH_HEAD
else
  git clone -q --depth 1 --branch "$RAMO" "$REPO" "$CODICE"
fi

cat > /etc/systemd/system/germoglio.service <<UNIT
[Unit]
Description=Casa dei Germogli
After=network-online.target
Wants=network-online.target

[Service]
User=germoglio
Group=germoglio
Environment=DATI=$DATI PORTA=80 TZ=Europe/Rome NODE_ENV=production
WorkingDirectory=$CODICE/giochi-server
ExecStart=/usr/bin/node src/server.js
AmbientCapabilities=CAP_NET_BIND_SERVICE
NoNewPrivileges=true
UMask=0077
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT

cat > /usr/local/bin/germoglio-codice <<CMD
#!/bin/sh
DATI=$DATI exec /usr/bin/node $CODICE/giochi-server/src/codice.js
CMD
chmod 755 /usr/local/bin/germoglio-codice

# Apre alle app la porta da fuori casa: indirizzo dietro Cloudflare Access e token di servizio.
cat > /usr/local/bin/germoglio-fuori <<CMD
#!/bin/bash
set -euo pipefail
read -rp "Indirizzo da fuori casa, per esempio https://giardino.esempio.it (\"no\" toglie): " u
i=""; s=""
if [ "\$u" != no ]; then
  read -rp "Client ID (finisce con .access): " i
  read -rsp "Client Secret (non si vede mentre lo incolli): " s; echo
fi
printf '%s\\n%s\\n%s\\n' "\$u" "\$i" "\$s" | DATI=$DATI /usr/bin/node $CODICE/giochi-server/src/fuori-config.js
[ ! -f $DATI/fuori.json ] || chown germoglio:germoglio $DATI/fuori.json
systemctl restart germoglio
CMD
chmod 755 /usr/local/bin/germoglio-fuori

systemctl daemon-reload
systemctl enable -q germoglio
systemctl restart germoglio

for _ in $(seq 1 20); do
  if curl -fsS http://127.0.0.1/ >/dev/null 2>&1; then
    echo "Tutto a posto: apri http://$(hostname -I | awk '{print $1}')"
    echo "Per creare il primo profilo serve un codice, da questa macchina: /usr/local/bin/germoglio-codice"
    exit 0
  fi
  sleep 0.5
done
echo "Il server non risponde. Ultime righe del registro:"
journalctl -u germoglio -n 20 --no-pager
exit 1
