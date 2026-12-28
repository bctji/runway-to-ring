# Web 20 · Build and verification

## Start from a clean checkout

Use Node 26 with the checked-in lockfiles. The game is a single HTML file with bundled fonts, data, rendering code, the WebAssembly engine and its JavaScript fallback. No runtime translation service, account or font CDN is required. The separate linked PDF handbooks require a connection unless already saved.

```sh
npm ci
npm --prefix qa ci
npm run build
node tools/web-check.mjs baseline
```

Open `build-web/index.html` on a desktop. Compare it byte for byte with `play/runway-to-ring.html`. Its release size is 10,763,585 bytes and its SHA-256 is `4018277c7720fce5df5c3e2166cdff79260f025420085084fd3cdaf63ab34857`. Both embedded flight providers are unchanged from Edition 19. The reference ascent produces `03b21c18`. The original Handover 6 artifact remains separately checked. See [Edition 19 build notes](build-19.md) for the C++ and Emscripten toolchain.

## Check flight behavior

Run `node tools/web-check.mjs` with `QUICK07_DOM=1` in the environment. The new tests cover language preference and links, localized help and controller labels, report content and export, XR input edges, sign texture refresh and instrument calls. For additional coverage run the following serially.

```sh
node tools/parity20.mjs --play
node tools/parity20.mjs --plain --keys --far --bias
node web/test/i18n-desktop20-layout.mjs
node qa/recorder-languages20.mjs
```

The first mission uses WebAssembly and the near side. The second uses the JavaScript fallback, keyboard steps, a deliberate injection error and the far side. Each runs from DFW to Pad 2, takes delivery, refuels, lands on the Moon, returns through Earth's atmosphere and stops on 17C. For each engine and route separately, compare English, Simplified Chinese, Spanish and a fourth run with language changes. The observer hashes submitted controls, state after physical steps, lunar steps, events, supply receipts and the terminal record. It requires different presentation traces. A quick `--smoke` stops after 1800 steps and cannot certify the trip. Results are simulation checks. A real person's timing can differ.

## Exercise the browser

On Windows set `RING_QA_D3D=1` for hardware-backed Chrome. The scripts below use a private test context and write local proof files. Run one graphics test at a time.

```sh
node qa/desktop20.mjs languages-desktop
node qa/international20.mjs languages-vr
node qa/headset11.mjs gateway build-web/index.html --expedition
node qa/box08.mjs build-web/index.html black-box
```

The headset trip accepts `RING_QA_LANG=zh-Hans` or `RING_QA_LANG=es`. The stereo harness uses real rendering with simulated poses and controllers. It cannot establish performance, comfort or readability on a physical Quest. For a physical check, follow [the flight notes](play-20.md), change language from the B panel during guided hand flight, inspect each switch label style and repeat in the walking and lunar menus. Compare both eyes, controller focus, resumed inputs and local recording access.

## Maintain a language

- `web/src/i18n/registry.js` resolves the browser choice, stored preferences and explicit link. The selected language and cockpit style are presentation preferences. Keep the command values, recorded facts and export schema stable.
- `web/src/i18n/index.js` resolves whole messages before composed labels. Add translations to the matching functional catalog, preserving all values and units. Keep prompts concise. A string shared by multiple instruments can require different translations by context.
- Desktop markup, instrument paint calls, and the WebXR panels use separate rendering adapters. The portable Black Box keeps its own language selection. Keep translated data escaped, and test offline reopening of exported reports.
- To add a fourth language, extend the registry and catalog columns, update the report and XR switchers and fallback rules, then run the same layout, state and coverage checks. The [font directory](../web/fonts/README.md) documents the optional glyph refresh. Recheck dynamic numbers and warnings after any edit.

The language selector links to the matching Web 19 master handbook. The English supplement and older historical material stay available as originally published.
