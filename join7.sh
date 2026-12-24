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
  [ $k = p ] && C=27 || C=26
  # 燈光、月光兩層是灰階輔助圖，細節少留一點就好
  ffmpeg -y -loglevel error -i $k.mp4 -i $k.mp4 -filter_complex "[1:v]trim=start_frame=0:end_frame=60,setpts=PTS-STARTPTS[b];[0:v][b]concat=n=2:v=1,split=3[x][y][z];[x]crop=iw/2:ih:0:0,hqdn3d=0.5:0.5:2:2[c];[y]crop=iw/2:ih/2:iw/2:0,hqdn3d=1.5:1.5:4:4[l];[z]crop=iw/2:ih/2:iw/2:ih/2,gblur=0.9,hqdn3d=2:2:5:5[m];[l][m]vstack[r];[c][r]hstack[v]" -map "[v]" -r 60 -c:v libx264 -profile:v high -preset slower -crf $C -g 1620 -keyint_min 600 -sc_threshold 0 -x264-params "aq-mode=3:rc-lookahead=60" -pix_fmt yuv420p -movflags +faststart -an film5/$k.mp4
done
ls -la film5
