# file-viewer

A Herdr mod that opens a file in its own tab, as large as a terminal. Depending on the file, you read it raw, see it rendered, edit it with safe saves (on remote machines too), zoom an image, or hand it to the macOS default app.

## What you see

- A tab named after the file. A 36px toolbar shows the path (shortened in the middle, `~` for home) on the left. On the right are a **Raw | Render** switch, a **✎ Edit** button and a **⋯** menu, each only when it applies. While editing, **Save** (filled when there are changes) and **Done** (or **Close…** with unsaved changes) replace ✎ Edit. On an image, **− Fit +** zoom buttons; the middle one shows the zoom in percent once zoomed.
- A banner under the toolbar appears for a save conflict, a missing file, a failed save, or an unsaved draft, with its buttons.
- Binary files show a centred card: name, size and type, and an **Open in default app** button.
- Colors, fonts and sizes come from the person's theme and settings.

## How it behaves

- What a file offers depends on its group:
  | Group | Examples | Raw | Render | Edit | Default app |
  |---|---|---|---|---|---|
  | 1 renderable text | md, markdown, mdx | yes | Markdown | yes | yes |
  | 2 partly renderable | html, htm | yes | HTML without CSS | yes | yes |
  | 3 plain text | code, txt, json, yaml, csv, svg, ipynb | yes | no | yes | yes |
  | 4 images | png, jpg, gif, webp, bmp | no | image | no | yes |
  | 5 other binaries | pdf, docx, xlsx, pptx, zip, mp4 | no | no | no | yes |
  An unknown extension is read: text goes to group 3, a NUL byte or unreadable bytes (for example Latin-1) to group 5.
- The viewer opens in the last mode picked for that extension (Raw or Render). Edit is never remembered, so a file always opens read-only.
- While a text file is open, read it from its source machine every 3 seconds. Raw, Render and a clean Edit buffer follow changes. Keep divergent unsaved edits and offer the conflict choices below. If the source already matches the edits, mark the buffer clean.
- Shortcuts while a viewer has focus: ⌘E edit, ⌘R switch Raw and Render, ⌘S save, ⌘O open in the default app. They come from `keys.json` and apply only to this mod.
- Images zoom with a trackpad pinch or the toolbar, from 5% to 800%. There are no zoom keys, because Herdr keeps ⌘=, ⌘− and ⌘0 for zooming the whole app. A small image stays centred; a large one scrolls to every edge.
- ⋯ holds Open in default app, Show in Finder, Save (while editing) and Close. Show in Finder is local only.
- Editing marks the tab `● name`. Save writes only if the file still holds what was opened. If someone (an agent, say) changed it meanwhile, the save is refused and the banner offers **Reload** (drop your edits) or **Save as conflict file** (`notes.conflict.md`, then `notes.conflict-2.md`). There is no overwrite-anyway. A deleted file offers only the conflict file.
- Close with unsaved changes asks Save, Discard or Cancel. The tab bar's × and ⌘W close without asking, so the viewer keeps a draft every 3 seconds and when the tab closes. Reopening the file offers to restore it, with the same conflict rule if the file changed since.
- Files over 400,000 characters show truncated and cannot be edited.
- Text files on another machine (a space's `machine`) can be edited and saved too. Machines without `sh`, `base64` and a SHA-256 tool stay read-only, with a note in the toolbar. Remote images and binaries show the card, and its **Open in default app** copies the file to `<appHome>/data/file-viewer/remote/<hash>/<name>` (`hc exec --on <machine> -- cat`, fresh on every open) and opens that copy, with a note about syncing back. While the viewer tab stays open, each save to that copy goes back (K-261127-15): the viewer polls the copy's modification time and size every 2 s, waits 1 s for the app to finish writing, and sends the bytes through `hc exec -i` to `.<name>.herdr-tmp` beside the target. If the target still has the SHA-256 the copy had when downloaded, the temp file replaces it (permissions and symlinks kept, as in a text save); if not, it is written as `name.conflict.ext` and the target is left alone. The card shows the last result. Once the tab closes, saves stay on this Mac.

## Built from

- Anything opens it with `run("tab.new", { name, mod: "file-viewer", props: { path, on } })`. `path` is absolute; `on` is the machine name, or null for this Mac. The `file-explorer` mod does this when a file is clicked.
- `mods/file-viewer/mod.json` is `{ "place": "none", "title": "File" }`, so it never docks by itself.
- `lib.js`: pure logic with no `herdr` import, tested by `node --test tests/lib.test.mjs`. It holds `groupOf`, `actionsFor`, `pickMode`, `conflictName`, `quoteSh`, `cacheName`, `utf8ToBase64`, `chunkBase64` and `remoteScripts`.
- `main.js`: the view. Raw is a readonly `EditorState`; Edit is a second, writable one with a `change` handler. Render uses `TextView.markdown` and `TextView.html` from `gpui-base`. Modes per extension live in `shared("file-viewer.modes")`, drafts in `shared("file-viewer.drafts")`. Local saves use `writeTextFile(path, text, expected)`, which checks and writes in one step.
- `remote-save.js`: remote saves over `exec(..., { on })`, in four steps. (1) Encode the text as base64 in pieces of at most 64 KB, each a whole number of base64 quads. (2) Append each piece to `.<name>.herdr-tmp` next to the target with `printf "%s" "$2" | base64 -d >> "$1"`. (3) Compare the target's SHA-256 (`sha256sum`, else `shasum -a 256`) with the hash of the text as opened (`crypto.createHash`). If they differ, delete the temp file and report a conflict. (4) Resolve symlinks first (`readlink -f`) so the save writes through a link, copy the target's permission bits to the temp file (`stat` + `chmod`), then `mv -f` it over the target. A new file (a conflict copy) uses a no-replace step that refuses an existing name. Every value goes in as `$1`, `$2`, never inside the script text.
- Images: `image()` loads only paths inside the app folder and needs an explicit size. The viewer symlinks the file into `<appHome>/data/file-viewer/images/<cacheName>` and sizes it from `sips -g pixelWidth -g pixelHeight`, fitted into 1400×900. Zoom multiplies that size through `on_pinch` and the toolbar. The image sits in a box with `min_w_full().min_h_full()` that grows with it.
- ⋯ and the close prompt are popups of the same mod (`props().menu` / `props().confirm`). A choice runs `file-viewer.<command>`, which Herdr delivers to the focused viewer only (`nextCommand()`).
- `keys.json` holds the `mod:file-viewer` section to merge into the person's `keys.json`.

## Watch out

- Herdr calls a view's `close()` when its tab closes. Don't name your own close action `close()`: running `tab.close` from it closes the next tab too, and on the last tab Herdr asks to close the space. Here `close()` only saves the draft; the menu's Close is `askClose()`.
- Read props with `props()` from "herdr". The `props` argument to `init` stays empty for a mod opened by `tab.new`.
- `readTextFile` throws on binary bytes. Classify by extension first and read only text groups, or images turn into cards.
- Herdr's script engine has no `TextEncoder`, `Buffer` or `btoa`. UTF-8 and base64 are done by hand in `lib.js`.
- A failed save that is not an outside change (read-only folder, full disk, machine without tools) keeps the editor and the draft, and says why. Only a real change on disk shows the conflict choices.
- While a draft banner is open, Edit is hidden, so a new edit cannot overwrite the waiting draft.
- A remote save keeps permissions and symlinks, but the owner becomes the user who saves.
- Remote save has an accepted race: a write by someone else between the hash check and the `mv` is overwritten. Local saves have no such gap.
- Linux caps one exec argument at about 128 KB, hence 64 KB pieces. Large remote saves take several round trips.
- Shortcuts in a `mod:` section can't take over keys Herdr binds globally (⌘=, ⌘−, ⌘0 and the like).
- Merging the shortcuts makes `keys.json` the person's own: Herdr stops adding new default shortcuts to it on upgrade.
- It runs programs: `open`, `sips`, `stat`, `wc`, `ls`, `ln`, and for remote saves `sh`, `base64`, `sha256sum` or `shasum`, `readlink`, `mv`, `chmod`. It reads and writes the files it opens, and writes under `<appHome>/data/file-viewer/`. No network.

## Done when

- `herdr-app check mods/file-viewer` passes, and `node --test tests/lib.test.mjs` passes.
- `herdr-app do tab.new '{"name":"README.md","mod":"file-viewer","props":{"path":"/absolute/README.md"}}'` opens the file in a tab.
- md opens in the last mode used for md; ⌘R switches Raw and Render; ⌘E edits; ⌘S saves; the tab shows ● while dirty.
- Saving after an outside change is refused, and nothing is overwritten. Save as conflict file writes `name.conflict.ext`.
- Closing a dirty viewer from ⋯ asks first. Closing it with × or ⌘W and reopening the file offers the draft, and ⌘W never asks to close the space.
- A pdf, docx or xlsx shows its card; ⌘O opens it in the default app; Show in Finder reveals it.
- A png or jpg renders inside the tab and zooms with a pinch and − Fit +.
- An unknown text file opens as raw text, an unknown binary as a card.
- A remote pdf or png opened in the default app and saved there replaces the remote file; if the remote file changed meanwhile, the save lands as `name.conflict.ext` instead.
- On a remote machine, editing and saving a text file works, and a save after an outside change is refused the same way.
