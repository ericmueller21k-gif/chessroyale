b=$1; o=/tmp/claude-0/s/926828309554/scratchpad/ho/$b; mkdir -p $o; cd /tmp/claude-0/s/926828309554/scratchpad/tv2/scripts/reel/music
export OPENBLAS_NUM_THREADS=1
case $b in town) python3 town.py --stereo --kbps 128 $o;; recluse) python3 phases_v.py --stereo --kbps 128 $o;; *) python3 handoff.py --stereo --kbps 128 $o $b;; esac > $o/log 2>&1; echo "$b exit $?" >> /tmp/claude-0/s/926828309554/scratchpad/ho/done.txt
