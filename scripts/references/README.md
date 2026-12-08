# Character reference

`character-sheet.webp` is the one man used for the app's illustrations: the same face and hair from the front,
three-quarter and side, plus full-body front and side views. Drawn with `gpt-image-2.6-sunburst` (high quality),
using the Mobility pictures in `public/stretches` as style examples.

To keep his face and hair the same in new pictures, send this sheet as the **first** reference image to OpenAI's
images/edits endpoint and say so in the prompt, for example:

> The FIRST attached image is the character sheet of the ONE man to draw. Copy his face and hair EXACTLY as on the
> sheet: the same face shape, eyebrows, eyes, nose and jaw, the same short dark hair with the same textured fringe and
> short sides, the same skin tone and build.

The sheet's head close-ups are enlarged, so also ask for realistic adult proportions (about 8 heads tall, a small head,
broad shoulders, long legs); otherwise the head comes out too big.

The design itself: a young athletic East/Southeast Asian man, warm light-tan skin, short dark-brown/black hair with a
neat textured fringe swept slightly to his right and short tapered sides, straight dark eyebrows, dark brown eyes, a
straight nose, a calm focused expression, clean-shaven. Plain red crew-neck t-shirt, plain black Muay Thai shorts with
a thin red trim, red boxing gloves, barefoot.

## Stick man (2D fighter)

`stick-man.png` is the stick-man design OpenAI drew (the "bold playful" one), used as the style reference for the
2D fighter pictures in `public/steps/`. Redraw them with `npm run step-images` (see
`scripts/generate-step-images.ts`); each step also gets a render of the app's skeleton as a pose guide.
