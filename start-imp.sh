#!/bin/bash
# Starter imperiet-grind rent (ingen singleton-konflikt)
D=/home/ai/.local/share/lopegutten-bot
rm -f $D/card-onkel/Singleton*
cd /home/ai/src/lopegutten-bot
LG_PROFILE=$D/card-onkel LG_CARD=X3XS5BBD2TFU exec node imperiet-grind.mjs 600 > $D/logs/imp-grind.log 2>&1
