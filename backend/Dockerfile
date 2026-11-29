# Use the official PHP 8.2 FPM image as a base
FROM php:8.2-fpm-alpine

# Install essential system dependencies (lean, no bloated compilers or LLVM)
RUN apk add --no-cache \
    postgresql-client \
    supervisor \
    curl \
    unzip \
    git \
    redis \
    python3 \
    py3-pip

# Install PHP extensions reliably using official extension installer
# Uses pre-compiled binaries or minimal temporary build tools, preventing OOM crashes
COPY --from=mlocati/php-extension-installer:latest /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_pgsql exif pcntl bcmath gd zip sockets redis opcache

# Increase PHP upload and POST limits for resource media uploads (videos/documents)
RUN printf "upload_max_filesize = 100M\npost_max_size = 105M\nmemory_limit = 512M\n" > /usr/local/etc/php/conf.d/uploads.ini

# Get Composer 2
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Install RoadRunner 2025 by copying the binary from the official image to bypass GitHub API rate limits
COPY --from=ghcr.io/roadrunner-server/roadrunner:2025 /usr/bin/rr /usr/local/bin/rr

# Set working directory
WORKDIR /var/www

# Set up Python venv for Laravel background scripts (PDF extraction, Gemini overviews, TradingView data)
# Cached layer: requests and pypdf are pure-python with no heavy C-dependencies (no grpcio)
ENV PATH="/var/www/venv/bin:$PATH"
RUN python3 -m venv /var/www/venv && \
    /var/www/venv/bin/pip install --no-cache-dir requests pypdf

# Install Composer dependencies (cached as long as composer.json/lock don't change)
COPY composer.json composer.lock ./
ENV COMPOSER_MEMORY_LIMIT=-1 \
    COMPOSER_NO_INTERACTION=1 \
    COMPOSER_ALLOW_SUPERUSER=1
RUN composer config --global process-timeout 600 && \
    composer install --no-interaction --no-scripts --no-autoloader --no-dev --ignore-platform-reqs

# Copy application source code
COPY . /var/www

# Ensure Laravel writable framework/cache directories exist before package:discover / autoload dump
RUN mkdir -p /var/www/storage/framework/views /var/www/storage/framework/cache/data /var/www/storage/framework/sessions /var/www/storage/logs /var/www/bootstrap/cache && \
    cp /usr/local/bin/rr /var/www/rr && chmod +x /var/www/rr /usr/local/bin/rr && \
    composer dump-autoload --optimize --no-dev

# Set permissions for Laravel
RUN chown -R www-data:www-data /var/www/storage /var/www/bootstrap/cache

# Expose port 8080 (Render / Railway default)
EXPOSE 8080

# Use custom entrypoint script to handle migrations and start Octane
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT ["docker-entrypoint.sh"]
