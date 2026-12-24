set -e
mkdir -p film2
for x in ld lp id ip sd sp; do
  ls c/${x}_*.mp4 | sort | sed "s/.*/file '&'/" > $x.txt
  ffmpeg -y -loglevel error -f concat -safe 0 -i $x.txt -c copy $x.mp4
done
for x in ld lp id ip; do
  ffmpeg -y -loglevel error -i $x.mp4 -t 1 -c:v libx264 -crf 9 -preset fast -bf 0 -pix_fmt yuv420p head.mp4
  printf "file '$x.mp4'\nfile 'head.mp4'\n" > l.txt
  ffmpeg -y -loglevel error -f concat -safe 0 -i l.txt -vf hqdn3d=0.8:0.8:3:3 -c:v libx264 -profile:v high -preset slower -crf 23 -g 120 -pix_fmt yuv420p -movflags +faststart -an film2/$x.mp4
done
mkdir -p film2/sd film2/sp
ffmpeg -y -loglevel error -i sd.mp4 -vf "hqdn3d=1:1:0:0,scale=1440:-2:flags=lanczos" -c:v libwebp -quality 70 -compression_level 5 -fps_mode passthrough film2/sd/%03d.webp
ffmpeg -y -loglevel error -i sp.mp4 -vf "hqdn3d=1:1:0:0" -c:v libwebp -quality 66 -compression_level 5 -fps_mode passthrough film2/sp/%03d.webp
for x in ld lp; do ffmpeg -y -loglevel error -i $x.mp4 -vf "select=not(mod(n\,360))" -fps_mode vfr -q:v 2 film2/$x-%02d.jpg; done
du -sh film2/*
