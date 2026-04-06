# ----------------------------------------------------
# Dockerfile for Frontend (Development)
# ----------------------------------------------------
FROM node:20-alpine

WORKDIR /app

# Install curl for docker-compose healthcheck
RUN apk add --no-cache curl

# Tách layer: Chỉ copy package.json và cài đặt thư viện trước
COPY package*.json ./
RUN npm install

# Copy toàn bộ source code
COPY . .

# Expose port (được định nghĩa trong docker-compose)
EXPOSE 80

# Lệnh mặc định sẽ được override trong docker-compose.yml
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "80"]
