FROM node:24-alpine AS build
WORKDIR /srv/cobro
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /srv/cobro
ENV NODE_ENV=production PORT=8787 DATA_DIR=/data WEB_ROOT=/srv/cobro/dist
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /srv/cobro/dist-server ./dist-server
COPY --from=build /srv/cobro/dist ./dist
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/api/salud || exit 1
CMD ["node", "dist-server/index.js"]
