# Which colours work?

Short answer: any plain colour, as long as the table is clearly different. The app
does not look for white or black pieces. It learns what your table looks like, also
in shade and bright light, and treats everything that differs as a piece.

It still compares shapes only. The picture on the pieces is ignored.

## Photos of real pieces

Nine phone photos of one puzzle, taken on a wooden table, brown leather, velvet and a
beige stool, some of them with glare or hard shadows. A joined pair counts as two pieces.

| Pieces | Table | Found | Before |
| --- | --- | --- | --- |
| White | Wood | 9 of 9 | 9 |
| White | Brown leather | 9 of 9 | 9 |
| White | Velvet | 9 of 9 | 9 |
| Black | Wood | 9 of 9 | 4 |
| Black | Brown leather | 9 of 9 | 0 |
| Black | Velvet | 5 of 9 | 0 |
| Blue and grey | Velvet | 9 of 9 | 0 |
| Blue and grey | Brown leather, strong glare | 5 of 7 | 2 |
| White, blue and black mixed | Beige stool | 23 of 27 | 0 |
| **Total** | | **87 of 97** | **33** |

What was missed: joined pairs with shiny or light spots along the edge, white pairs on
the beige stool, and two pieces that touched each other.

## Other colours, simulated

One photo with 41 white pieces, recoloured on the computer. Real pieces reflect
differently, so read this as a hint and not as proof.

| Table | White | Black | Red | Green | Yellow | Blue |
| --- | --- | --- | --- | --- | --- | --- |
| Wood | 41 | 40 | 41 | 41 | 41 | 41 |
| Grey | 38 | 41 | 40 | 40 | 41 | 41 |
| White | **0** | 40 | 41 | 41 | 41 | 41 |
| Black | 41 | **0** | 41 | 41 | 41 | 41 |

## Are the suggestions still right?

- Seven gaps with a known answer, 250 pieces to choose from (most of them made up from
  real edges): the right piece came first every time, six times as a "Strong match".
- With the right piece taken away, none of 25 spots showed a wrong "Strong match".
- On the photo of the black puzzle, the app suggests a piece or pair for all four corners of the gap,
  three of them as a "Strong match". These have not been tried on the table yet.

## For the best result

- Pick a table that differs clearly from the pieces: dark for light pieces, light for dark ones.
  A plain sheet or towel under the pieces is enough.
- Avoid glare, and hold the phone level. In a test with the black photo tilted by
  another 8 to 12 degrees, the app no longer found a sure match.
- Leave a little space between the pieces.

## How it works

1. The most common colours in the picture are candidates for the table. The one that
   makes the most pieces appear wins.
2. The table colour is learned separately for each part of the picture, so shade and light
   may change across it.
3. Every pixel is compared with the table around it. A shadow keeps the colour of the
   table and gets darker, a piece changes the colour. That is how the two are told apart.
4. For pieces brighter than the table, the exact edge is where a pixel is half table and half piece.

The code is `tables` and `against` in [`public/core.js`](../public/core.js).
