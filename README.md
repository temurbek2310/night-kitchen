<a href="https://temurbek2310.github.io/night-kitchen/"><img src="docs/preview/banner.jpg" alt="Night Kitchen: an open recipe scrapbook with a scallop plate, a handwritten lemon chicken recipe and a pan on a gas flame"></a>

<h3 align="center"><a href="https://temurbek2310.github.io/night-kitchen/">Open the book</a></h3>

Night Kitchen is a 3D recipe scrapbook for the browser: a worn leather binder of handwritten recipes, food photographs, market lists, tape and receipts. Drag the cover to open it, turn its pages by hand, and rearrange anything stuck inside.

There are no picture, model or video files in the app. Every dish is modelled in code, lit and photographed when the page loads, then printed onto the paper.

![A pointer opening the cover, turning two pages, fanning the book and closing it](docs/preview/demo.webp)

## Handling the book

<table>
<tr>
<td width="50%"><img src="docs/preview/turn.jpg" alt="A page bending halfway through a turn"><br><b>Turn.</b> The sheet bends and follows your pointer, throwing a shadow on the page below.</td>
<td width="50%"><img src="docs/preview/fan.jpg" alt="The pages fanned out around the rings"><br><b>Fan.</b> Spread the pages around the rings, then drag to riffle through them.</td>
</tr>
<tr>
<td width="50%"><img src="docs/preview/stick.jpg" alt="A tomato sticker being placed beside a cake recipe"><br><b>Stick.</b> Drag scraps from the tray, or add your own pictures. Move, rotate, resize and layer them.</td>
<td width="50%"><img src="docs/preview/orbit.jpg" alt="The open book seen from the side"><br><b>Orbit.</b> Look at the binder, rings and page edges from the side.</td>
</tr>
</table>

Your arrangement is saved in your own browser. **reset** brings the original pages back.

## Six spreads, one evening

The book follows a night in a kitchen, from the first pan to the last candle.

<table>
<tr>
<td width="50%"><img src="docs/preview/spread-1.jpg" alt="Scallops, lemon herb chicken and a pan over a flame"><br><b>Service.</b> Lemon herb chicken and the first order</td>
<td width="50%"><img src="docs/preview/spread-2.jpg" alt="A market stall, a shopping list, eggs and a leek"><br><b>Market.</b> Eggs, leeks, basil and stall 14</td>
</tr>
<tr>
<td width="50%"><img src="docs/preview/spread-3.jpg" alt="Spaghetti, drying pasta sheets and a tin of tomatoes"><br><b>Pasta.</b> Fresh dough, drying sheets, a tin of pomodoro</td>
<td width="50%"><img src="docs/preview/spread-4.jpg" alt="A cherry cake, croissants and piping sketches"><br><b>Bakery.</b> Butter cake, croissants, piping notes</td>
</tr>
<tr>
<td width="50%"><img src="docs/preview/spread-5.jpg" alt="An espresso, a bar and a receipt"><br><b>Bar.</b> Affogato and the bill for table 9</td>
<td width="50%"><img src="docs/preview/spread-6.jpg" alt="Candles, film strips and a sealed envelope"><br><b>After service.</b> Candles, film strips, lights out</td>
</tr>
</table>

## The design

![The palette: cocoa, chestnut, cream, rose, butter, ochre and tomato, with the four typefaces](docs/preview/design.jpg)

- **A dark room, a lit table.** The background stays a quiet cocoa brown so the paper and food carry the colour.
- **One paper colour per page.** Cream, rose, butter and ochre alternate, so you can feel where you are in the book.
- **Type chosen by who is writing.** Cursive for the cook, a book serif for printed tickets, a slab for the name plate.
- **Nothing sits straight.** Scraps are tilted, overlapped and taped, and some hang over the edge, like the towel and the tomato tin.
- **Controls stay out of the way.** The tools are a few plain words at the side. The book itself is the interface.

### The larder

Forty of the 65 scraps in the tray.

![Forty scraps, including lemons, garlic, cheese, recipe cards, tickets, fabrics and food photographs](docs/preview/larder.jpg)

### On a phone

The tools move to the bottom edge, and the tray scrolls sideways.

![The cover, an open spread and the sticker tray on a phone-sized screen](docs/preview/phone.jpg)

## How it is made

1. **Model.** Food is built from three.js geometry: peppercorns, pasta strands, croissant layers.
2. **Photograph.** Each dish is rendered many times with small shifts of lens and light, which gives soft focus and soft shadows.
3. **Print.** Paper, tape, tickets and cloth are drawn on a 2D canvas, then composed with the photographs into full pages.
4. **Bind.** The pages become textures on sheets that bend around the rings as you drag.

The photographs develop while you look at the cover, and a small counter shows the progress.

## Run it

Download the repository and open `index.html`. There is nothing to install or build.

<details>
<summary><b>All controls</b></summary>
<br>

| Control | What it does |
| --- | --- |
| **turn** | Drag or click the cover or a page. Click a numbered tab to jump. |
| **stick** | Drag scraps onto the page. Select one to rotate, resize, reorder or remove it. **+ add** uses your own pictures. |
| **orbit** | Drag to look around the book. |
| **– / +** | Zoom. The mouse wheel and pinch also work. |
| **front** | Return to the front view. |
| **fan** | Fan out the pages. |
| **close** | Shut the book. |
| <kbd>←</kbd> <kbd>→</kbd> | Turn the page |
| <kbd>Delete</kbd> | Remove the selected scrap |
| <kbd>Ctrl</kbd> or <kbd>⌘</kbd> + <kbd>Z</kbd> | Undo |
| <kbd>Esc</kbd> | Clear the selection, or leave the fan |

</details>

<details>
<summary><b>Where things are in the code</b></summary>
<br>

| File | Contents |
| --- | --- |
| `js/pages.js` | Page layouts and printing. Edit `LAYOUT` to rearrange the book. |
| `js/scraps.js` | Paper goods and the list of every scrap |
| `js/food.js` | Food models |
| `js/shots.js` | The finished photographs: composition, light, colour |
| `js/studio.js` | The camera and lighting behind the photographs |
| `js/book.js` | Binder, bending pages, lights |
| `js/app.js` | Interaction and saving |
| `js/util.js` | Noise, paper and texture helpers |

</details>

## Credits

Built with [three.js](https://threejs.org) (MIT licence). Set in Cormorant Garamond, Cedarville Cursive, Crimson Text and Besley (SIL Open Font License).

## Licence

The code is available under the [MIT License](LICENSE). Three.js and the typefaces keep their own licences.
