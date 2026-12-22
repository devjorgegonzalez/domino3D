FROM node:20-bookworm-slim

# Dependencias del sistema requeridas por Chromium Headless + FFmpeg para Remotion
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ffmpeg \
    fonts-liberation \
    fonts-dejavu-core \
    fonts-noto-color-emoji \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpango-1.0-0 \
    libcairo2 \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install

COPY tsconfig.json remotion.config.ts ./
COPY public ./public
COPY src ./src

ENV REMOTION_BROWSER_EXECUTABLE=/usr/bin/chromium

CMD ["npx", "remotion", "render", "src/index.ts", "DominoVenezolanoInfografia", "/app/out/domino-venezolano-infografia.mp4", "--codec=h264", "--crf=18", "--browser-executable=/usr/bin/chromium", "--gl=angle", "--angle=swiftshader"]
