set -e
# 母帶只壓一次，去掉每秒一次的畫質跳動；起點先看到亮著的山，月亮再入鏡
mkdir -p film3; S=2460
for x in ld lp; do
  ls c/${x}_*.mp4 | sort | sed "s/.*/file '&'/" > $x.txt
  ffmpeg -y -loglevel error -f concat -safe 0 -i $x.txt -c copy $x.mp4
  N=$((2880-S)); M=$((2940-N))
  ffmpeg -y -loglevel error -i $x.mp4 -i $x.mp4 -filter_complex "[0:v]trim=start_frame=$S:end_frame=2880,setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=0:end_frame=$M,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1,hqdn3d=0.6:0.6:2.5:2.5[v]" -map "[v]" -r 60 -c:v libx264 -profile:v high -preset slower -crf 21 -g 2940 -keyint_min 600 -sc_threshold 0 -x264-params "aq-mode=3:rc-lookahead=60" -pix_fmt yuv420p -movflags +faststart -an film3/$x.mp4
done
ls -la film3
