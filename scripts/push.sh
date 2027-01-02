#!/bin/sh
# Push to main, but never a broken page. Jan 2, 2027: a commit made after a merge conflict carried conflict marks in index.html and
# version.json, and the live app was broken for two minutes. Use this instead of `git push origin HEAD:main`.
cd "$(dirname "$0")/.." || exit 1
if git diff --name-only HEAD | grep -q . ; then echo "push.sh: there are changes that aren't committed."; exit 1; fi
if git grep -nE '^(<<<<<<< |>>>>>>> )' -- . ':!docs' ; then echo "push.sh: merge-conflict marks in the files above. Nothing was pushed."; exit 1; fi
python3 -c "import json; json.load(open('version.json'))" || { echo "push.sh: version.json isn't readable. Nothing was pushed."; exit 1; }
python3 build.py --check || { echo "push.sh: index.html doesn't match src/. Nothing was pushed."; exit 1; }
git push origin HEAD:main
