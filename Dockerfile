FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY tsconfig.json ./
COPY src ./src
COPY public ./public
COPY data ./data
EXPOSE 3000
CMD ["npx", "tsx", "src/server.ts"]
