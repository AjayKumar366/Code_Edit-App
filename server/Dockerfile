FROM node:20-alpine
RUN apk add --no-cache docker-cli
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --only=production
COPY . .

EXPOSE 5000
CMD ["node", "src/server.js"]