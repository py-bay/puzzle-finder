# Puzzle finder

**Try it: [puzzle.pybay.de](https://puzzle.pybay.de)** (open it on your phone)

Phone camera web app that matches plain white jigsaw pieces by shape. Scan the
loose pieces, point at a corner of the gap, and it shows which piece fits and
where it lies on the table. Overlapping scans are joined into a map that points
from the piece to its place.

<img src="docs/puzzle.jpg" width="800" alt="Puzzle with two large gaps in its white sky and white loose pieces around it">

| 1. Scan the loose pieces | 2. Point at the gap | 3. See both places |
| --- | --- | --- |
| <img src="docs/scan.jpg" width="250" alt="Scanning: recognised pieces are outlined in green, new ones in yellow"> | <img src="docs/match.jpg" width="250" alt="A strong match: the piece circled among the loose ones and shown in pink in the gap"> | <img src="docs/detail.jpg" width="250" alt="Detail view: where the piece lies and where it goes"> |

Corners of the gap work best: with two known edges there is usually one clear
match, with a single edge many pieces look alike. Keep a few scanned loose
pieces in view: the app uses them to work out the camera angle.

Loose pieces you have already joined in twos, threes or fours are scanned as one
larger piece and matched to a gap as a whole.

It is meant as a helper for the parts where the picture gives you nothing to go
on, such as a large white background. The rest of the puzzle stays yours.

> **Vibe-coded with Claude Opus 5.6.** The code, tests and docs were written by
> AI in Claude Code from a person's prompts, photos and feedback, and tried out
> on a real puzzle. It has had no line-by-line human code review.

## Results

The first three matches, found in ordinary handheld photos of a real puzzle with
a large white area. All three were tried on the table and fitted. Since then the
person solving it estimates that more than 95 % of the suggested matches fitted.
That is one person's impression from one puzzle, not a formal count.

<img src="docs/matches.jpg" width="600" alt="Pieces A, B and C among the loose pieces, and the places where they fit">

Measured offline on those same photos, so a small sample:

| Test | Result |
| --- | --- |
| Same loose piece recognised from another angle | 37 of 38 |
| Right piece ranked first among 250 (213 of them synthetic) | 7 of 7 views of 3 places |
| Strong match shown with the camera angle 7 degrees off | 20 of 24 simulated cases (7 of 24 without using known pieces as a ruler) |
| Wrong "strong match" when the right piece was missing | 0 of 25 spots checked |
| Joined pieces placed in a painted gap, scanned from another photo | right one first in 9 of 12 gaps, strong match in 8, no wrong strong match |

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
"Start over" in the app deletes the scanned pieces. "Export scan data" on the start
page saves them as a file on your device, with the photos only if you choose so.

## Battery

The camera pauses while the detail view, the map or another app covers it, and
switches off completely after a few seconds. An unchanged picture is analysed only
now and then, and after two minutes without movement the camera pauses until you tap.

## Feedback

Does it work with your puzzle, or not at all? Both help. Open an
[issue](https://github.com/py-bay/puzzle-finder/issues) or write to
puzzle.defuse954@passmail.net. Useful to know: number of pieces, colour of the
pieces and the table, and which phone. Issues are public, so check photos before
you attach them.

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
The start page links to this project and shows the deployed `sha-<commit>`.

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
