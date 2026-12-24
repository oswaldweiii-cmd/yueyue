set -e
mkdir -p film5
python3 - <<'P'
import glob,json;V={}
for f in glob.glob('c/v_*.json'):V.update(json.load(open(f)))
json.dump(V,open('film5/vis.json','w'),separators=(',',':'))
P
cp c/*-0.png film5/
for k in p d; do
  ls c/${k}_*.mp4 | sort | sed "s/.*/file '&'/" > $k.txt
  ffmpeg -y -loglevel error -f concat -safe 0 -i $k.txt -c copy $k.mp4
  [ $k = p ] && C=${CP:-25} || C=${CD:-24}
  ffmpeg -y -loglevel error -i $k.mp4 -i $k.mp4 -filter_complex "[1:v]trim=start_frame=0:end_frame=60,setpts=PTS-STARTPTS[b];[0:v][b]concat=n=2:v=1,hqdn3d=0.6:0.6:2.5:2.5[v]" -map "[v]" -r 60 -c:v libx264 -profile:v high -preset slower -crf $C -g 2460 -keyint_min 600 -sc_threshold 0 -x264-params "aq-mode=3:rc-lookahead=60" -pix_fmt yuv420p -movflags +faststart -an film5/$k.mp4
done
ls -la film5
