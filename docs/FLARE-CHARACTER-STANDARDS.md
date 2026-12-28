# Flare: character standards

How Flare looks, moves and is lit, everywhere he shows up. This covers Flare only.

**The goal:** Flare looks like a real, physical collectible that came to life on a film set. You should feel like you could pick him up.

**Status:** the real toy look below was approved by Cochran Films on December 28, 2026. This is the only Flare. The velvet and steel look before it is gone from the code.

## 1. What never changes

These make him Flare. No version may change them.

- **His shape.** Round face inside a black lens ring, a mane made of aperture blades with orange petals behind it, big hands, short legs, a tail that ends in a furry mic.
- **His proportions.** Both versions use the same model. Nobody sculpts a second Flare.
- **His face.** Two big eyes that touch, heavy black brows, a small black nose, three freckles on each cheek, a wide smile with two small fangs.
- **His clothes.** Cream track jacket with black ribbed collar and cuffs, gold zipper, black pants, orange and cream sneakers, and a roll of tape on his hip.
- **The mark.** The official Cochran Films C sits on his chest in gold, straight on the fabric. No patch, no box, no outline, no redraw.
- **His colors.** Black, white and gold. The orange in his petals, shoes and eyes is a deeper shade of the same gold.
- **His personality.** Helpful, quick, a little cheeky. He is always "he".

| Color | Where | Value |
| --- | --- | --- |
| Brand gold | The mark, zipper, trim | `#ffb200` |
| Flare gold | Face and hands | Between `#ea9f09` and `#ffb200` in normal light |
| Deep gold | Petals, shoes, eyes | `#dc7600` |
| Set black | Blades, ring, pants, brows | `#1d1a1c` |
| Cream | Jacket, shoe caps, eyes | `#f3ebdd` |

## 2. What he is made of

He is a real toy, molded and put together by hand, about 30 cm (12 inches) tall. Every grain, seam and scratch is sized for that. If a texture makes him look tiny or giant, it is wrong.

| Part | Real material | What to look for |
| --- | --- | --- |
| Face and hands | Soft-touch silicone | Matte, a fine molded grain, a little light passing through at the thin parts. Each hand is one cast piece, with no lines between the fingers |
| Brows, lids, nose, mouth line | Black rubber | Raised, with a soft round edge |
| Petals | Orange soft-touch rubber | Thick, matte, a wide soft highlight |
| Mane blades | Matte black rubber | Thick pads with a rounded edge and a molded grain. They never shine like metal |
| Lens ring | Matte black rubber | One round bumper all the way round, with a gold ring inside it |
| Gold trim, zipper, tape ring | Molded gold rubber | Chunky teeth you could count |
| Jacket | Cream soft-touch rubber | A fine grain and real seams, not cloth |
| Collar, cuffs, waistband | Black rubber, molded in ribs | Fat round ribs with shade between them |
| Shoes | Cream toe, orange heel, black laces and sole | Four real parts that meet at a step |
| Tail tip | Mic windscreen fur | The only soft hair on him. It hangs and lags behind him |
| Eyes | Clear glass over an amber iris | The iris sits behind the glass. A window and one small light show in it |
| The mark | Gold, set into the chest | It follows the curve of his chest and never floats over it |
| Sunglasses | Dark glass, bowed outward | They reflect the room, and the reflection slides as he turns |

**Small flaws are part of it.** A scuffed toe, a rubbed edge, a speck of dust. You notice them on the second look, not the first. He is well kept, not dirty.

## 3. Light

- **Main light:** one large, soft, slightly warm light, high and to the left of the camera.
- **Edge lights:** a warm one behind his left shoulder and a cool one behind his right. They lift the black mane off a black page.
- **Fill:** low. Shadows stay open enough to read the black parts, but they are still shadows.
- **Floor:** he always touches the ground. Dark and tight right under the shoes, soft and wide further out. If he jumps, the shadow fades and spreads.
- **Bounce:** the floor lights him from below in its own color. Cream page, warm bounce. Black page, almost none.
- **Reflections:** his eyes and ring reflect the lights that are really there. Never paint a highlight on.

## 4. How he moves

He weighs something. Movement starts in the eyes and ends in the tail.

1. **Eyes first.** They jump to a new thing and rest there, with tiny darts in between. They never glide like a camera.
2. **Then the head,** with a small dip as it turns.
3. **Then the body, hands, mane and tail,** each a little later than the last.

- Upper lids ride on the eyes: they lower when he looks down.
- A blink closes fast and opens slower. He often blinks when he looks somewhere new.
- His pupils open a little when someone comes close. The gold in his eyes always shows.
- Squash and stretch is small. He is a solid thing, not a balloon.
- When he points, he points at the right thing, and his eyes go there before his hand does.
- When he holds something, his fingers wrap it or it rests on his palm. When he touches something, the fingertip meets it: no gap, and nothing passes through. When he sits, the edge carries him.
- His thumbs are on the inside when his palms face down, like yours.
- When someone has reduced motion turned on, he is a still picture.

## 5. Two quality levels, one Flare

| | Cinematic | Real-time |
| --- | --- | --- |
| **Use it for** | Ads, campaigns, social posts, product demos, share images, print | The live Flare on the website, on phones and computers |
| **How it is made** | A film renderer that follows real light | Drawn live in the visitor's browser |
| **Fur, on the mic only** | Real strands | Thin layers that read as strands |
| **Speed** | Minutes per picture | 60 frames a second on a laptop, 30 or more on a phone |
| **Downloads** | Not on the site, only its pictures | No picture files. His textures are made in the browser. |
| **Where it lives** | `scripts/site/cinema/` | `scripts/site/cue/`, materials in `real.js` |

Both start from the same model, the same poses and the same list of materials, so a change to his shape shows up in both.

**The match test.** Put the two side by side at the size people will see them. Someone who has never seen Flare should say "same character, better camera". Check these first: face color, eye size and highlight, blade brightness, jacket cream, and how he sits on the floor.

## 6. Do and don't

**Do**

- Keep him matte. Only the glass in his eyes may shine.
- Show him with real things in real rooms: an apple box, a lens, a roll of tape, a slate, a desk.
- Leave room around him. Never crop him unless it is a planned close-up.
- Look at him at phone size before you call it done.

**Don't**

- Don't make him look like shiny plastic, flat, or like a cheap video game character.
- Don't add outlines, painted highlights or cartoon shading.
- Don't put a box, patch or outline behind the mark.
- Don't borrow another character's shape, face or pose. References are for finish and light only.
- Don't bring in colors outside black, white and gold. The one exception is the red carpet jacket visitors can dress him in.
- Don't use a picture generator to redraw him. Use the model.

## 7. How to make a picture

Cinematic, from the top folder of this project:

```bash
pip install bpy scipy pillow
```

```bash
node scripts/site/cinema/export.mjs out stand wave
```

```bash
python scripts/site/cinema/render.py out/stand.json out/stand.png --w 1520 --h 1640 --samples 160
```

- `--shot` picks the framing: `full`, `face`, `bust`, `hand`, `shoes`, `chest`, `mic`, `set`.
- `--set studio` puts him on an apple box on a film set. Use it with the `sit` pose and `--shot set`.
- `--set desk` puts him at a wooden desk by a window, with his hand on a storyboard. `touch.js` puts a fingertip on an exact spot.
- Without a set, the background is see-through and his shadow comes with him.

**After any change to him,** make every picture of him again, so the site, the emails and the app all show the same Flare. From `scripts/site`:

| Command | What it makes |
| --- | --- |
| `node stills.mjs` | Every still pose on the site, and premiere night in every outfit (live version) |
| `node openings.mjs` | The opening film phones play, in all 8 outfits, about a minute each. Then run `npm run build` |
| `bash cinema/poses.sh` | The 20 cinematic poses in `cinema/poses/`, about 2 minutes each |
| `node share.mjs` | The picture phones and apps show when someone shares a page (cinematic) |
| `node mail.mjs` | The top of all 18 emails (cinematic). Then raise `LOOK` in `public/api/_lib/email/layout.js` and push the templates to Resend |
| `node characters.mjs made book` | On Branding: his drawing, his clay, and the pages of his rule book |
| `node film/render.mjs shots wide logo crew run end`, the same for `tall`, then `node film/finish.mjs` | The Branding film. Those are the four shots he is in, about 20 minutes a size |

Some pictures are taken by hand, as plain screenshots of our own site and emails, so take them again too: the package builder on a phone (`public/assets/story/builder.webp` and `builder-card.webp`), the invoice and receipt emails (`invoice.webp` and `receipt.webp`, same folder), and our front page in the list of websites we built (`public/assets/sites/cochran-films.webp` and `cochran-films-2160.webp`). The iPhone app packs him from this project (see `Tools/Flare` there).

To change a pose for one picture, like a hand resting on a box, see the note at the top of `export.mjs`. Poses are listed in `scripts/site/cue/poses.js`.

## 8. Before anything goes live

- [ ] Side by side with the last approved Flare: same shape, same proportions, same face
- [ ] The mark is the official one, clean, with nothing behind it
- [ ] Both quality levels pass the match test
- [ ] Checked on a black page, a cream page and a gold one
- [ ] Checked at phone size and in a close-up
- [ ] Smooth on a phone and a laptop, with no stall when he first appears
- [ ] Reduced motion shows a still picture
- [ ] Approved by Cochran Films
