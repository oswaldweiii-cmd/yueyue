set -e
mkdir -p film
for k in d p; do
  ls c/${k}_*.mp4 | sort | sed "s/.*/file '&'/" > $k.txt
  ffmpeg -y -loglevel error -f concat -safe 0 -i $k.txt -c copy $k.mp4
  # 尾巴多接開頭 1 秒，給網頁交疊用
  ffmpeg -y -loglevel error -i $k.mp4 -t 1 -c:v libx264 -crf 9 -preset fast -bf 0 -pix_fmt yuv420p head.mp4
  printf "file '$k.mp4'\nfile 'head.mp4'\n" > l.txt
  for q in 24 27; do
    ffmpeg -y -loglevel error -f concat -safe 0 -i l.txt -vf hqdn3d=0.8:0.8:3:3 -c:v libx264 -profile:v high -preset veryslow -crf $q -g 120 -pix_fmt yuv420p -movflags +faststart -an film/$k-$q.mp4
  done
  ffmpeg -y -loglevel error -i $k.mp4 -vf "select=not(mod(n\,360))" -fps_mode vfr -q:v 2 film/$k-%02d.jpg
done
ls -la film
