FROM node:26.13.1-alpine3.24

WORKDIR /app

COPY service/package.json service/package-lock.json ./service/
RUN cd service && npm ci --omit=dev

COPY service/ ./service/
COPY clients/web-app/ ./clients/web-app/

RUN mkdir -p /data && chown node:node /data

ENV PORT=8023 \
    TASKIFY_DB=/data/tasks.db \
    TASKIFY_WEB_ROOT=/app/clients/web-app

USER node
WORKDIR /app/service

EXPOSE 8023

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8023/health >/dev/null || exit 1

CMD ["node", "src/server.js"]
