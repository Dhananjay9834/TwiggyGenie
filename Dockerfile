FROM node:22-alpine AS build

WORKDIR /workspace
COPY backend/package*.json ./backend/
RUN npm --prefix backend ci

COPY backend ./backend
COPY data ./data

WORKDIR /workspace/backend
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["npm", "start"]
