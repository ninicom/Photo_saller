# ----------------------------------------------------
# Dockerfile for FastAPI Python AI Service (Development)
# ----------------------------------------------------
FROM python:3.11-slim

# Prevent Python from writing pyc files to disk and buffering stdout
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgl1 \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Tách layer: Copy file requirements và cài đặt các thư viện trước
COPY requirements.txt .

# Cài đặt Python packages
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --default-timeout=1000 --no-cache-dir -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu

# Sau đó copy toàn bộ source code
COPY . .

# Expose FastAPI port
EXPOSE 8000

# Lệnh dưới đây bị overrides trong docker-compose.yml 
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
