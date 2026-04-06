# ----------------------------------------------------
# Dockerfile for Node.js Backend (Development)
# ----------------------------------------------------
FROM node:20-alpine

WORKDIR /app

# Cài đặt openssl cần thiết cho Prisma
RUN apk add --no-cache openssl

# Tách layer: Chỉ copy các file cấu hình package và cài đặt thư viện trước
COPY package*.json ./
RUN npm install

# Copy toàn bộ source code
COPY . .

# Generate Prisma Client
RUN npx prisma generate

EXPOSE 3000

# Lệnh chạy mặc định (sẽ được ghi đè trong docker-compose)
CMD ["npm", "start"]
