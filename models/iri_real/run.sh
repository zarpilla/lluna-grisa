cd ~/.cache/tebia-tmp/mh; export BLENDER_USER_RESOURCES=$PWD/bl TMPDIR=~/.cache/tebia-tmp
s=$1; shift; ~/.local/opt/blender-5.2.5-linux-x64/blender -b -P $s -- "$@" 2>&1 | grep -v 'Fra:\|^\[INFO\|Saved\|Time:\|^$' | cut -c1-900 | tail -${T:-25}
