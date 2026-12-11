FROM node:24-alpine
WORKDIR /app
RUN mkdir data && chown node:node data
COPY server.mjs index.html login.html theme.html ./
USER node
ENV HOST=0.0.0.0
EXPOSE 8080
CMD ["node","server.mjs"]
