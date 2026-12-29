# TESSR Yearly Wrap-up 2026: web component

`tessr-wrapup.js` draws a member's wrap-up story from the wrap-up endpoint JSON. It holds no member data. Put it inside TESSR's own popup and give it the JSON.

## Files

| File | What it is |
|---|---|
| `tessr-wrapup.js` | The component. One file, no dependencies. Pictures are inside it. |
| `demo.html` | Test page: sample JSON buttons, a JSON box and a live preview. |
| `source/` | Source, pictures (TESSR logo from app.tessr.us, and Teo the mascot in `teo/`) and `build.py`. Run `python build.py` to rebuild `tessr-wrapup.js`. |

The JSON fields follow the spec "TESSR Yearly Wrap-up 2026 Spec", plus three optional fields that are not in the spec yet:

| Field | Story | What it does |
|---|---|---|
| `comments_by_month` | all three | 12 numbers, January to December. |
| `renditions_by_month` | artist | 12 numbers. |
| `statuses_by_month` | reviewer, planner | 12 numbers: status changes the member made. |

They fill the line under the most active month, such as "In those months, you commented 68 times and uploaded 47 renditions." Without them the line hides and the slide still works.

## Use in Vue

1. Load the file once, for example in `index.html` or the app entry:

   ```js
   import './tessr-wrapup.js';
   ```

2. Tell Vue that `tessr-wrapup` is a web component.

   Vue 3 with Vite (`vite.config.js`):

   ```js
   vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'tessr-wrapup' } } })
   ```

   Vue 2:

   ```js
   Vue.config.ignoredElements = ['tessr-wrapup'];
   ```

3. Put it in the popup:

   ```vue
   <Modal v-model="open">
     <tessr-wrapup :data.prop="wrapupJson" @close="open = false" />
   </Modal>
   ```

   `wrapupJson` is the response of `GET /workspace/{ws_code}/wrap-up/2026`. On 404, do not show the entry point.

## Size

The story is a wide pop-up, drawn at 884 × 476. It scales down to fit its box and keeps its shape. Set the size with CSS:

```css
tessr-wrapup {
  position: relative;
  display: block;
  width: min(884px, calc((100vh - 48px) * 884 / 476));
  max-width: 100%;
  height: auto;
  aspect-ratio: 884 / 476;
}
```

If your popup sets the size with its own class on the tag, put these lines in that class. Remove any old fixed size, such as 420 × 760: it makes the story very small. The component does not draw the dark background behind the popup. Your popup must add it.

## API

| Kind | Name | What it does |
|---|---|---|
| Property | `data` | The endpoint JSON (object or JSON text). Setting it starts the story at slide 1. |
| Attribute | `image-base` | Base URL for a relative `profile_image`, for example `https://files.tessr.app`. |
| Attribute | `hide-close` | Hides the X button, when the popup has its own. |
| Attribute | `no-font` | Does not load the Lato font from Google Fonts (use when TESSR already loads Lato). |
| Event | `close` | The member pressed X, or "Back to TESSR" on the "no wrap-up" screen. Close the popup. |
| Event | `error` | The data cannot be a wrap-up: not valid JSON, not one object, or an unknown `story`. `detail = { message }`. The component shows nothing. Hide the entry point and log the message. |
| Event | `download` | The member pressed "Download image" on the card. `detail = { blob, filename }`. The component then saves the PNG itself. Call `event.preventDefault()` to stop that and save it your own way. |
| Event | `downloaderror` | The PNG could not be made. `detail = { message }`. |
| Event | `slidechange` | `detail = { index, kind, total }`, for analytics. |
| Method | `goTo(i)`, `next()`, `prev()` | Moves between slides. |
| Method | `toPNG()` | Returns a Promise with the card as a 1080 × 1350 PNG `Blob`. |
| Getter | `slideKinds`, `index` | The slides this member gets, and the current one. |
| Getter | `picks` | The TESSR type and tip this member gets, or `null` when there is no story. |
| Static | `TessrWrapup.check(json)` | Lists errors and warnings against the spec, such as missing fields or numbers sent as text. Useful in tests. |

The member moves with the round Next arrow, the progress bars at the top (click one to go to that slide), a swipe, or the arrow keys. The Next arrow appears when the animation of the slide ends.

The layout is for desktop. On a phone in portrait the whole story shrinks to the screen width, so the text is very small.

## What the component decides

- Numbers sent as text, such as `"342"` or `"1,234"`, are read as numbers. `TessrWrapup.check()` warns about them.
- `story` is read in any case (`"Artist"` works). An unknown story or broken JSON shows nothing and sends `error`. No data (`null`) shows nothing, with no event.
- Whole numbers: every number in the JSON is rounded to a whole number when it comes in (0.5 rounds up). A number that rounds to 0 counts as 0, so its tile or slide hides. Points by month are rounded month by month, and the yearly total is the sum of those.
- Which slides show: a slide whose number is 0 or empty is hidden.
- `"story": "none"` shows the "Not enough to wrap up… yet!" screen.
- Tip: one tip from the role's list (Artist 4, Reviewer 9, Planner 3) plus 3 tips for everyone, picked at random. The pick comes from `ws_user_role_id` (a number or a text code such as `"5lz9uep"`) and `year`, so a member sees the same tip every time and the card matches.
- TESSR type: Reviewer = The Seer, Planner = The Knight. An Artist gets The Torchbearer (completions, `hero`), The Wizard (`comments`) or The Guardian (`projects` + `episodes`): each number is divided by its typical value in `TYPICAL`, and the highest wins. A tie keeps the earlier type. The `TYPICAL` values are placeholders: set them from production counts before launch.
- Process level: the Planner top people slide uses the studio's own name from `entities_created` level 2, as sent. No plural is added. Without a name it says "processes".
- Episode level: the Planner cycle slide and card use the studio's own name from `entities_created` level 3. Artist and Reviewer always say "episodes", because their JSON has no level name.
- Avatars: `profile_image` if set, otherwise `initial` on `color.bgColor` in `color.textColor`. A broken image falls back to the initial.

## Sound

The wrap-up plays background music and short sound effects. The browser makes all the sound from code, so there are no audio files and nothing to load.

- It starts after the member's first click or key press on the page. Browsers block sound before that.
- It stops when `close` fires, or when the popup hides or removes the component.
- The mute button is next to the X. The choice is saved in `localStorage` as `tessr-wrapup-muted`.
- It stays silent on the "no wrap-up" screen, and when the member's device is set to reduce motion.

The source is `source/sound.src.js`.

## Card image

"Download image" draws the card on a canvas (no extra library) and saves `tessr-wrap-up-2026.png`, 1080 × 1350. The file name holds no member name.

Where the save works:

- TESSR: yes, it is a normal web page. Not tested in TESSR yet.
- `demo.html` opened from your PC: yes.
- The demo artifact on claude.ai: no. claude.ai blocks downloads that a page starts itself, so the button only shows a short message there.

The logo in the PNG and the Teo pictures on the slides are `data:` images. TESSR's security policy (CSP) must allow `img-src data:`. If it blocks them, Teo does not show and the PNG saves without the logo. On iPhone and iPad, Safari opens the image in a preview or share sheet instead of a Downloads folder.

## Not done yet

- Fonts: Lato loads from Google Fonts unless `no-font` is set. If TESSR blocks Google Fonts, set `no-font` and load Lato in TESSR.
- `TYPICAL` values for the Artist type are placeholders.
- Not tested inside TESSR's Vue popup.
- Sound: not tested in Safari or on phones.
- No phone layout.
