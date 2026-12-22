# The site in one image: the page built with Node, then the Go server with the
# page built into it. compose.yaml runs it with PostgreSQL.

FROM node:24-slim AS page
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web .
RUN npm run build

FROM golang:1.27-alpine AS server
WORKDIR /src
# the image forbids other Go versions; an older 1.27 already on this computer may not be go.mod's: let it fetch that one
ENV GOTOOLCHAIN=auto
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=page /src/web/dist/page web/dist/page
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /typetrain ./cmd/typetrain

FROM scratch
COPY --from=server /typetrain /typetrain
# localhost inside a container cannot be reached from outside it
ENV ADDR=0.0.0.0:3000
EXPOSE 3000
USER 65534
ENTRYPOINT ["/typetrain"]
