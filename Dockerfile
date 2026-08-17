# syntax=docker/dockerfile:1
FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm install && cd server && npm install && cd ../client && npm install
COPY . .
RUN npm run build

FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=4100
COPY --from=build /app/package*.json ./
COPY --from=build /app/server/package*.json ./server/
RUN cd server && npm install --omit=dev && npm cache clean --force
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/client/dist ./client/dist
RUN mkdir -p /app/server/data && chown -R node:node /app
USER node
EXPOSE 4100
WORKDIR /app/server
CMD ["node", "dist/index.js"]