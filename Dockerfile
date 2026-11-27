# syntax=docker/dockerfile:1

# ---- base: shared Node image + dependencies ----
FROM node:26-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- dev: Vite dev server with hot reload (used by docker-compose) ----
FROM base AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# ---- build: type-check, test and produce dist/ ----
FROM base AS build
COPY . .
RUN npm test && npm run build

# ---- prod: serve the static build with nginx ----
FROM nginx:1.29-alpine AS prod
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
