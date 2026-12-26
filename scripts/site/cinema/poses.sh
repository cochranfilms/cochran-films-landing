#!/bin/bash
# Makes the cinematic Flare again, in every pose the share pictures and the emails use, into poses/. About 2 minutes each.
#   bash poses.sh                 all of them
#   bash poses.sh wave invoice    only the ones named
# PYTHON=... picks the python that has bpy, scipy and pillow (see render.py). MODELS=... keeps the exported models there.
cd "$(dirname "$0")" || exit 1
py=${PYTHON:-python3}; tmp=${MODELS:-$(mktemp -d)}; mkdir -p poses "$tmp"
# picture: pose, how wide (all are 820 tall, the same as the live ones in public/assets/flare), words on the board. What comes after a + is explained in export.mjs.
all='wave wave+{"when":[0.6,0.6]} 760
stand stand 760
thumbs thumbs 760
proud proud 760
think think 760
listen listen 760
call call 760
work work 760
sit sit+{"L":{"p":[-1.14,0.3,0.1],"f":[-0.3,0.04,0.95],"q":[0,-1,0]},"R":{"p":[1.14,0.3,0.1],"f":[0.3,0.04,0.95],"q":[0,-1,0]}} 760
sleep sleep 760
shrug shrug 760
oops oops 760
walk walk+{"when":[0.45,1]} 760
point-down pointD 760
point-left pointL 820
point-right pointR 820
present present 820
cheer cheer+{"when":[0.9,0]} 820
slate slate 820 Lights.\nCamera.|1|1
invoice slate 760 Your\ninvoice|1|1'
while read -r file pose wide board; do
  [ $# -gt 0 ] && [[ " $* " != *" $file "* ]] && continue
  if [ ! -f "$tmp/$file.json" ]; then node export.mjs "$tmp/x" "$pose${board:+:$board}" > /dev/null && mv "$tmp/x/${pose%%+*}.json" "$tmp/$file.json"; fi
  "$py" render.py "$tmp/$file.json" "$tmp/$file.png" --w "$wide" --h 820 --samples 72 > "$tmp/$file.log" 2>&1 < /dev/null || { tail -3 "$tmp/$file.log"; exit 1; }
  "$py" -c "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], quality=93, method=6)" "$tmp/$file.png" "poses/$file.webp" && echo "$file"
done <<< "$all"
