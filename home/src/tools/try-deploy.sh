# the whole deploy, on a copy, served on 8089
rm -rf /tmp/site; cp -r /home/claude/claudeslab /tmp/site; cd /tmp/site; rm -rf .git /tmp/hc.hash
node scripts/collect-note-cards.mjs > /tmp/hc.json && node scripts/build-home-index.mjs /tmp/hc.json index.html . && node scripts/collect-cups.mjs && node scripts/collect-cups.mjs . familyroom/index.html familyroom/seats SEATS:ADDON seat
