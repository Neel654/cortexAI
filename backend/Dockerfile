FROM node:22-alpine
ARG SERVICE
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY shared ./shared
COPY ${SERVICE}/package*.json ./${SERVICE}/
RUN npm ci --omit=dev --prefix ${SERVICE}
COPY ${SERVICE} ./${SERVICE}
WORKDIR /app/${SERVICE}
USER node
CMD ["node", "index.js"]
