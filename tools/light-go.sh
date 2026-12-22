# bash tools/light-go.sh "west,east,..." [prefix] ; env WX, BOX pass through
cd /c/Game; ONLY=$1 PRE=$2 timeout 240 node tools/light-run.mjs light tools/light-shots.mjs | grep -v "png\|SLOW" | cut -c1-300 | head -${N:-30}
cd shots; f=(); for k in ${1//,/ }; do f+=(light-$2$k.png); done; node ../tools/light-sheet.mjs light-S$2.png ${f[@]}
