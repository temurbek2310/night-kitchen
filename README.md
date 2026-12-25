# Night Kitchen

An interactive 3D recipe scrapbook, written entirely in code with HTML, CSS and three.js. There are no image,
model or video files: the food photographs and stickers are small three.js still lifes rendered when the page
loads, and the paper, tapes, tickets and fabrics are drawn on canvases.

**[Open the live demo](https://temurbek2310.github.io/night-kitchen/)**

## Run it

Open `index.html` in a browser. No build step or server is needed.

## Controls

| Tool | What it does |
| --- | --- |
| turn | Drag the cover or a page, or click it. Click a numbered tab to jump. Left and right arrow keys also work. |
| stick | Drag scraps from the tray onto the page. Select one to move, rotate, resize, reorder or remove it. `+ add` uses your own pictures. |
| orbit | Drag to look around the book. |
| – / + | Zoom (the mouse wheel and pinch also work). |
| front | Reset the view. |
| fan | Fan out the pages; drag to riffle through them. |
| close | Shut the book. |

Your layout is saved in your own browser. `reset` in the tray restores the original pages.

## Files

- `js/util.js`: noise, paper and texture helpers
- `js/studio.js`, `js/food.js`, `js/shots.js`: the photo studio, the food models, the finished shots
- `js/scraps.js`: paper goods, and the catalogue of every scrap
- `js/pages.js`: page layouts and printing (edit `LAYOUT` to rearrange the book)
- `js/book.js`: the binder, bending pages, lights
- `js/app.js`: interaction and saving

three.js is MIT licensed. The fonts, embedded in `css/fonts.css`, are under the SIL Open Font License.
