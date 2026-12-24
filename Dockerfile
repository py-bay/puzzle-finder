# nginx.org publishes this image on ghcr.io; the Docker Hub copy stopped in Oct 2026.
FROM ghcr.io/nginx/nginx-unprivileged:1.31.11-alpine-slim
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
# show the deployed version on the start page
ARG COMMIT
USER root
RUN if [ -n "$COMMIT" ]; then cd /usr/share/nginx/html && \
  sed -i "s|<!--version-->|<a href='https://github.com/py-bay/puzzle-finder/commit/$COMMIT' target='_blank' rel='noopener'>sha-$COMMIT</a>|" index.html && \
  grep -q "sha-$COMMIT" index.html; fi
USER 101
EXPOSE 8080
