# bash run.sh <script> …  (Blender 5.2.5 amb l'MPFB de la carpeta de treball de l'Iri)
cd "$(dirname "$0")"; AQUI=$PWD; W=~/.cache/tebia-tmp/vet; mkdir -p $W; cd $W; export BLENDER_USER_RESOURCES=$HOME/.cache/tebia-tmp/mh/bl TMPDIR=~/.cache/tebia-tmp
s=$1; shift; ~/.local/opt/blender-5.2.5-linux-x64/blender -b -P $AQUI/$s -- "$@" 2>&1 | grep -v 'Fra:\|^\[INFO\|Saved\|Time:\|^$' | cut -c1-900 | tail -${T:-25}
