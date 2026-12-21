#!/bin/bash
# status.sh — ett blikk over alt som kjører (lopegutten). Live: watch -n 60 ~/lopegutten/status.sh
B=/home/ai/.local/share/lopegutten-bot
L=$B/logs
S=$B/gudfar/makt-speedrun.log
A=$(ls -t $B/onkel/attempts-makt-*.jsonl 2>/dev/null | head -1)

echo "═══ MAKT-PIPELINE ═══════════════════════════════"
if pgrep -f makt-pipeline.sh >/dev/null; then echo "lever ✓  (pid $(pgrep -f makt-pipeline.sh | head -1))"
else echo "DØD ✗  start: cd $B/onkel && setsid nohup bash makt-pipeline.sh >> pipeline.out 2>&1 &"; fi
pgrep -f "speedrun.mjs" >/dev/null && echo "fase A: speedrun kjører (rulett-ramp mot Gudfar)"
pgrep -f "makt-run" >/dev/null && echo "fase B: MAKTRUN KJØRER — høster kasse/keeper mot Y2K!"
grep -o 'cycle [0-9]*: [^"]*' $B/onkel/pipeline.out 2>/dev/null | tail -1 | sed 's/^/  /'
[ -n "$A" ] && echo "  forsøk i $(basename $A): $(wc -l < "$A")"
echo "  siste speedrun-hendelser:"
tail -2 "$S" 2>/dev/null | sed 's/^/    /'

echo
echo "═══ PUMPE: Kas-Gjest → STATSKASSA (Sæther-kassa) ═"
if pgrep -f pump-card.mjs >/dev/null; then echo "lever ✓"
else echo "DØD ✗  start: cd $B && setsid nohup bash -c 'while [ ! -f card-gjest/STOP ]; do LG_PROFILE=$B/card-gjest node pump-card.mjs 480; sleep 120; done' > logs/pump-kas-wrap.out 2>&1 &"; fi
tail -2 "$L/pump-rdgjest.log" 2>/dev/null | sed 's/^/  /'
echo "  kasse/turn (siste checkpoint): $(grep -o '"kasse":[0-9]*' "$L/pump-rdgjest.log" 2>/dev/null | tail -1)  $(grep -o '"turn":[0-9]*' "$L/pump-rdgjest.log" 2>/dev/null | tail -1)"

echo
echo "═══ VOKTER + STOPPER ════════════════════════════"
pgrep -f kas-watchdog.sh >/dev/null && echo "vokter ✓  (varsler via notify-send)" || echo "vokter død ✗  start: setsid nohup bash $B/kas-watchdog.sh &"
for f in $B/onkel/STOP-pipeline $B/onkel/STOP-makt $B/gudfar/STOP $B/card-gjest/STOP; do
  [ -e "$f" ] && echo "  ⚠ STOP-fil: $f (fjern den for å kjøre videre)"
done

echo
echo "═══ STENG NED ALT ═══════════════════════════════"
echo "  alt stopp:      touch $B/onkel/STOP-pipeline $B/gudfar/STOP $B/card-gjest/STOP"
echo "  kun pumpen:     touch $B/card-gjest/STOP"
echo "  november-liste: curl -s 'https://lopegutten.com/api/top.php' | python3 -m json.tool | head -40"
