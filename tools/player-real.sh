#!/bin/bash
# bash tools/player-run.sh script.mjs : runs shot.mjs, retries when the shared GPU drops the context, hides that noise
for i in 1 2 3 4; do o=$(node tools/shot.mjs player "$1" 2>&1); if echo "$o" | grep -q "CONTEXT_LOST\|Shader Error 0\|TargetCloseError"; then echo "retry $i"; sleep 6; else break; fi; done
echo "$o" | grep -v "bake\|^$" | cut -c1-400 | head -${2:-40}
