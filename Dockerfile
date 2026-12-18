# Pinned here, in package.json engines and in publish.yml. Move all three together.
FROM node:24-alpine

LABEL org.opencontainers.image.source="https://github.com/kalpak44/acestream-proxy"
LABEL org.opencontainers.image.description="Curated AceStream IPTV playlists with XMLTV EPG"

# Browser playback transcodes interlaced broadcast video that browsers cannot decode.
RUN apk add --no-cache ffmpeg

WORKDIR /app

# Reproduces the committed lockfile exactly; `npm install` would resolve afresh on every build.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

EXPOSE 8000

# node directly, not `npm start`: npm would swallow SIGTERM and every stop would wait out
# the grace period.
CMD ["node", "src/index.js"]
