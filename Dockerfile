FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY server ./server

ENV PORT=10000
ENV NODE_ENV=production

EXPOSE 10000
CMD ["node", "--experimental-sqlite", "--no-warnings", "server/index.mjs"]
