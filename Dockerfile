FROM node:22-alpine AS builder
WORKDIR /app

ARG VITE_API_BASE_URL=http://divulgacion.ine.gob.ve/api/v1
ARG VITE_BASE_PATH=/boveda/
ARG VITE_REPORT_LOGO_URL=

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_BASE_PATH=$VITE_BASE_PATH
ENV VITE_REPORT_LOGO_URL=$VITE_REPORT_LOGO_URL

COPY package.json package-lock.json* ./
RUN npm ci || npm install

COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html/boveda

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
