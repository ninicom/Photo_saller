# ----------------------------------------------------
# Dockerfile for FastAPI Python AI Service
# ----------------------------------------------------

# Multi-stage approach optional, but for Python ML a single optimized slim stage is often better to manage system libraries.
FROM python:3.11-slim

# Prevent Python from writing pyc files to disk and buffering stdout
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install system dependencies required by OpenCV and other ML libraries
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgl1 \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements stringently
COPY requirements.txt .

# Install Python packages
# We point to the PyTorch CPU index to avoid downloading multi-gigabyte GPU binaries
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu

# Copy the application code
COPY . .

# Expose FastAPI port
EXPOSE 8000

# Non-root user
RUN adduser --disabled-password --gecos '' ai_user
USER ai_user

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
