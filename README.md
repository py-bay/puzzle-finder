# Puzzle finder

[![puzzle.pybay.de](https://img.shields.io/website?url=https%3A%2F%2Fpuzzle.pybay.de%2Fhealthz&label=puzzle.pybay.de&up_message=online&down_message=offline)](https://puzzle.pybay.de)
[![Image build](https://github.com/py-bay/puzzle-finder/actions/workflows/image.yml/badge.svg?branch=main)](https://github.com/py-bay/puzzle-finder/actions/workflows/image.yml)
[![License: MIT](https://img.shields.io/github/license/py-bay/puzzle-finder)](LICENSE)

<img src="docs/before-after.jpg" width="800" alt="Before: a puzzle with two large gaps in its white sky and a frustrated face drawn into one of them. After: the finished puzzle and a thumbs up.">

You are stuck on a puzzle where all the pieces look the same. The bird is done,
the cliff is done, and what is left is sky. White sky. Three hundred pieces of it.

Point your phone at the table. Puzzle finder compares the shapes and shows you
which piece fits and where it is lying.

Open **[puzzle.pybay.de](https://puzzle.pybay.de)** on your phone. It is free, with nothing to install and no account.

**Did it work for you, or not at all?** I'd like to hear both:
[open an issue](https://github.com/py-bay/puzzle-finder/issues) or write to
[puzzle.defuse954@passmail.net](mailto:puzzle.defuse954@passmail.net).

## How to use it

| 1. Scan the loose pieces | 2. Point at the gap | 3. See both places |
| --- | --- | --- |
| <img src="docs/scan.jpg" width="250" alt="Scanning: recognised pieces are outlined in green, new ones in yellow"> | <img src="docs/match.jpg" width="250" alt="A strong match: the piece circled among the loose ones and shown in pink in the gap"> | <img src="docs/detail.jpg" width="250" alt="Detail view: where the piece lies and where it goes"> |

- **Aim at corners of the gap.** Two known edges usually leave one clear match.
  With a single edge, many pieces look alike.
- **Use a table in another colour.** Dark for light pieces, light for dark ones.
- **Leave a little space** between the loose pieces, and keep a few of them in view.
- **Already joined two, three or four pieces?** Scan them as they are. They are
  matched as one big piece.

<img src="docs/colours.jpg" width="800" alt="White, black and blue pieces on leather, velvet, wood and a beige stool. Recognised pieces are outlined in green, joined ones in pink">

Real photos with the pieces the app found: single ones in green, joined ones in pink.
[Results by colour and table](docs/colours.md)

> [!CAUTION]
> **Limitations**
>
> - **Colours:** Made for plain pieces in one colour. The table has to be clearly
>   different: white on white or black on black does not work. Pieces with a colourful
>   picture are untested.
> - **Shapes:** Classic pieces with four corners, tabs and sockets, all about the same
>   size. No random cut, figure-shaped or 3D puzzles.
> - **Accuracy:** With more than 200 light pieces on a wooden table, I'd estimate that
>   more than 95 % of the suggestions fitted. Other colours are recognised, but their
>   suggestions have hardly been tried on a real puzzle yet.

## How it works

No voodoo and no trained AI model, just geometry. To the app, a white piece is
not white. It is four curves.

<img src="docs/how.jpg" width="800" alt="Three steps: a piece with its outline and four corners marked, its four edges drawn as separate curves, and the piece laid into the gap">

1. **Trace.** The app learns the colour of your table. Where it ends, a piece begins:
   that border becomes a fine outline, and the four corners split it into edges.
2. **Flatten.** Nobody holds a phone perfectly level. All pieces lie flat and are
   about the same size, so the app looks for the camera angle at which that is
   true and removes the tilt.
3. **Try everything.** Each scanned piece is turned and nudged into the gap, tab
   into socket, until the curves lie as close together as they can. What counts is
   the distance that remains, measured in piece widths.

The picture shows a real case. The best of 40 pieces was 0.6 % of a piece width
off, the runner-up 1.1 %. "Strong match" only appears when the best piece is this
close *and* clearly ahead of the second.

## Your pictures stay on your phone

Everything is computed in your browser and stored only there. No upload, no
account, no analytics. You don't have to take my word for it:

- Load the page, switch on airplane mode, and keep puzzling.
- The server sends a security policy that forbids the page to send data anywhere
  (`connect-src 'none'`, see [`nginx.conf`](nginx.conf)).
- The whole app is three readable files in [`public/`](public).

"Start over" deletes the scanned pieces. "Export scan data" saves them as a file
on your device, with photos only if you choose so.

## Run it yourself

    docker run --rm -p 8080:8080 ghcr.io/py-bay/puzzle-finder:latest

Then open http://localhost:8080. On any other address the camera needs HTTPS.

## About

Vibe-coded with Claude Opus 5.6: the code, tests and docs were written by AI from
one puzzler's prompts, photos and feedback, and tried out on a real puzzle. There
was no line-by-line human code review.

[MIT license](LICENSE). The bundled Outfit font is under the
[SIL Open Font License](public/outfit-LICENSE.txt).
