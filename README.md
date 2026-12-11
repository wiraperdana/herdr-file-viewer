# herdr-file-viewer

A [Herdr](https://herdr.dev) mod that opens a file in its own tab: raw, rendered (Markdown, HTML, images with pinch zoom), editable with safe saves that never overwrite an agent's change (also on remote machines), or in the macOS default app.

It pairs with [herdr-file-explorer](https://github.com/wiraperdana/herdr-file-explorer), whose file clicks open here. Both come together, already arranged, in the [herdr-personalos](https://github.com/wiraperdana/herdr-personalos) layout.

Open text files refresh every three seconds, including files on another Herdr machine. If you have unsaved edits and the versions differ, the viewer keeps your buffer and offers to reload the file or save your version as a conflict copy.

## Install

Ask the agent inside Herdr to add `herdr.dev/mods/wiraperdana/herdr-file-viewer`. Or by hand:

```sh
cp -R mods/file-viewer ~/.config/herdr-app/mods/
herdr-app check ~/.config/herdr-app/mods/file-viewer
```

Then merge the shortcuts (⌘E edit, ⌘R Raw/Render, ⌘S save, ⌘O default app, only while a viewer has focus) from `keys.json` into `~/.config/herdr-app/keys.json`. Add the `mod:file-viewer` section; don't replace your other keys. Editing `keys.json` makes it yours, so Herdr stops adding new default shortcuts to it on upgrade.

Open a file from anywhere:

```sh
herdr-app do tab.new '{"name":"notes.md","mod":"file-viewer","props":{"path":"/absolute/path/notes.md"}}'
```

From another mod: `run("tab.new", { name, mod: "file-viewer", props: { path, on } })`, where `on` is the machine name or null.

Run the tests with Node 18 or newer. The loader supplies the Herdr host APIs for viewer tests:

```sh
node --experimental-loader ./tests/fixtures/herdr-loader.mjs --test tests/*.test.mjs
```

See [RECIPE.md](RECIPE.md) for how it is built and what to adapt.

## License

Apache-2.0. See [NOTICE](NOTICE).
