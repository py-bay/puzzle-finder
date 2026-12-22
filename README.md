# Puzzle finder

Phone camera web app that matches plain white jigsaw pieces by shape. Scan the
loose pieces, point at a corner of the gap, and it shows which piece fits and
where it lies on the table. Tap a picture to zoom out in steps. Overlapping scans are joined
into a map of the table that points from the piece to its place.

Corners of the gap work best: with two known edges there is usually one clear
match, with a single edge many pieces look alike.

> **Vibe-coded with Claude Opus 5.6.** The code, tests and docs were written by
> AI in Claude Code from a person's prompts, photos and feedback, and tried out
> on a real puzzle. It has had no line-by-line human code review.

## Local first: nothing leaves your device

Camera frames, photos and scanned pieces are processed in your browser and
stored only in its IndexedDB. There is no backend, account, analytics or
third-party request. You don't have to take that on trust:

- **The browser enforces it.** The server sends a Content-Security-Policy with
  `connect-src 'none'` and `form-action 'none'`, which blocks fetch, XHR,
  WebSocket, beacons and form posts. See [`nginx.conf`](nginx.conf).
- **Check it yourself.** Open the browser's developer tools, Network tab, and
  scan some pieces: only the app's own static files are loaded. Once the page
  is open you can also switch on airplane mode and keep using it.
- **Read it.** The app is three unminified files in [`public/`](public).

The server only delivers those files, and its access log is turned off. A proxy
or ingress in front of it may still log page requests (IP address, time).
"Start over" in the app deletes the scanned pieces.

## Files

- `public/core.js` – detection, tilt correction, shape matching (no dependencies)
- `public/worker.js` – runs the core in a Web Worker and stores the piece library
- `public/index.html` – camera view and UI

## Run locally

    docker build -t puzzle-finder .
    docker run --rm -p 8080:8080 puzzle-finder

Open http://localhost:8080. The camera only works on `localhost` or over HTTPS.

## Image

Every push to `main` builds `ghcr.io/py-bay/puzzle-finder:latest` and `:sha-<commit>` for
amd64 and arm64. Tags such as `v1.0.0` also get a version tag.

## Kubernetes

1. In `k8s/puzzle-finder.yaml`, change the host, ingress class and issuer.
2. Private image: create a pull secret and uncomment `imagePullSecrets`.

       kubectl create secret docker-registry ghcr --docker-server=ghcr.io \
         --docker-username=<user> --docker-password=<token with read:packages>

   A public package needs no pull secret. New GHCR packages can start out private,
   even for a public repository: change it under the package's settings.
3. `kubectl apply -f k8s/puzzle-finder.yaml`

The camera needs HTTPS, so the ingress must have a valid certificate. If a proxy
sets its own `Permissions-Policy` or `Content-Security-Policy`, keep
`camera=(self)` and `connect-src 'none'`.

## License

[MIT](LICENSE). The bundled Outfit font is under the
[SIL Open Font License](public/outfit-LICENSE.txt).
