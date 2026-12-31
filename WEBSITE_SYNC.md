# Keep the website in step with the app

**The website was last matched to Lycosa 0.10.1** (released 2026-12-29), on 2026-12-31.

Only released features belong on the website. A feature that is still in a sprint, or merged but in no release yet, waits.

## Where everything is

| Place | What it is |
| --- | --- |
| `site/` | The website. Only this folder is published. |
| `site/index.html`, the block **LYCOSA DATA** | Everything that comes from the app: version, numbers, links, screenshots, cards, FAQ, demo. **An update is mostly an edit here.** |
| `site/assets/shots/` | The real screenshots |
| `site/assets/app/` | The app's own style, icons and logos. Made by a tool, never edited by hand. |
| `site/assets/demo.js` | The pages of the demo |
| `site/assets/site.js` | Builds the page from the data, and the Windows, macOS, Linux window |
| `site/assets/spider.js` | What the spiders do |
| `tools/` | Two helpers for an update, and the source of the 3D spider and its hair |

## What changed in the app, and where to change it here

| Changed in the app | Where to change it on the website |
| --- | --- |
| A new release | Data 1 `app`: `version`, `released`, `matchedTo`, `matchedOn`. Data 6 `releases`: add the new card on top, delete the last one. Data 2: `releases` + 1. The first lines of this file. |
| Number of providers | Data 2 `providers`, and the name in data 9 `providers.groups` |
| Local model programs, permission modes | Data 2 `localPrograms`, `modes`. Modes also in data 9 `modes`, and in the text of the first card in data 5. |
| A new feature | Data 5 `features`: a new card, or new words in an old one. Keep an even number of cards. |
| A page looks different | New screenshots (the tool copies them), then the page in `site/assets/demo.js` |
| Colors, buttons, icons of the app | Run `tools/copy-from-app.mjs` |
| Name, order or icon in the left menu | Data 9 `menu` |
| Settings panel | Data 9 `settings` |
| A new page in the app | See below |
| Bot templates | Data 9 `bots.templates` |
| Example sessions, answers, models | Data 9 `cli`, `models` |
| Example workflow, documents, usage | Data 9 `workflow`, `knowledge`, `usage` |
| The real screenshots | Files in `site/assets/shots/`, names and descriptions in data 4 `shots`. `bug-hunting.webp` is taken by hand in the app (Workflows, bug-bounty-hunting); the tool does not copy it. |
| FAQ (price, users, sandbox, signing) | Data 7 `faq`. When the installers are signed, change the answer about the warning. |
| Download, guide, other links | Data 3 `links`. The download link always opens the newest release, so it stays. |
| The window frame of the app | Look at `desktop-tauri/src-tauri/tauri.conf.json` and `src/appearance.rs` in the app. The frames are in `site/index.html`, style "the window of each system". |
| The spider | Data 8 `spider`. There are three: the one with **real hairs** for strong computers (`spider-fur.bin`), the **light 3D** one for the others and phones (`.glb`), and **pictures** for browsers without 3D (`sprites/`). The page measures the speed and chooses. To see one: add `?spider=real`, `?spider=3d` or `?spider=pictures` to the address. How long it stays in the opening: `stayMs` (3000 = 3 seconds). A new model: put the `.glb` into `site/assets/spider/` under a **new name**, write the name there, and make its hair with `python3 tools/spider_fur.py`. After a change in `tools/*.src.js`, run `sh tools/build-spider.sh`. |

## The steps for an update

1. In the folder of the Lycosa code, take the released version:
   `git fetch --tags` and then `git checkout v0.10.2`
2. In this folder, copy the style, icons and screenshots:
   `node tools/copy-from-app.mjs C:\path\to\Lycosa`
3. See what differs:
   `node tools/check-app.mjs C:\path\to\Lycosa`
   It compares the version, tag, numbers, menu, settings, modes, templates, provider names, release cards and screenshots. It cannot read what a feature does.
4. Change each `DIFF` with the table above.
5. Read the new part of `CHANGELOG.md`. For each entry under *Added* and *Changed*, ask: does a visitor want to know this? Then change the feature cards, the FAQ and the demo.
6. Run step 3 again until it says "The website matches this version of the app."
7. Only if the website moves to another address: in `site/index.html`, search for `SHARE PICTURE` and change the address in the two lines below it.
8. Test with the checklist below, then publish (README-DEPLOY.md).

### A new page in the app

1. Data 9 `menu` (or `settings`): add `{ id, label, icon }`. It works at once: the page says that it isn't in the demo.
2. To copy it for real, write a function in `site/assets/demo.js` that returns its HTML, with the class names of the app (`desktop-tauri/src/features/…`). Add it to `SCREENS`.
3. When the app has a new style file, add its name to the list in `tools/copy-from-app.mjs`.
4. Its example data goes into the data block, not into `demo.js`.

## Checklist before publishing

Start it with `npx serve site` and open the address that it shows. A double click on `index.html` works too, but then without the 3D spider.

- [ ] `node tools/check-app.mjs …` finds no difference
- [ ] No red lines in the browser's console (F12)
- [ ] The version is right in the demo (bottom right, and Settings → About) and on the first release card
- [ ] Windows, macOS, Linux: both windows change together, also with the arrow keys
- [ ] Demo: open every page of the menu; approve and reject a change; run the workflow; stop and start a bot; search in Knowledge
- [ ] On a phone, or in a narrow window: nothing goes over the edge, and every button can be pressed
- [ ] The spider runs away from the mouse, and never stands on a text or a button
- [ ] A strong computer shows the spider with real hairs (the browser's console says `Spider: real hairs`), and nothing is slow
- [ ] The download link opens the newest release
- [ ] The first lines of this file and `matchedTo` have the new version
