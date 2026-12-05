# What's New widget

[![License](https://img.shields.io/github/license/brianmcleer/whats-new-widget)](LICENSE) [![Release](https://img.shields.io/github/v/release/brianmcleer/whats-new-widget?display_name=tag)](https://github.com/brianmcleer/whats-new-widget/releases) [![Issues](https://img.shields.io/github/issues/brianmcleer/whats-new-widget)](https://github.com/brianmcleer/whats-new-widget/issues)

ArcGIS Experience Builder custom widget that adds a bell-and-red-dot
notification pattern to public-facing map applications. Click the bell to
see what's new, dot disappears across browser sessions until the next
announcement is published.

Version 1.2.0 adds an optional notification feed: the bell can also read
messages from one shared hosted table, so a notice such as planned
maintenance or an outage reaches every app that carries the widget
without republishing any of them.

Uses the [Calcite Design System](https://developers.arcgis.com/calcite-design-system/)
for the popover and dialog (`calcite-popover`, `calcite-dialog`,
`calcite-icon`), so positioning, theming, RTL, and accessibility come
from Calcite for free. The bell button is a small custom React
component so the icon can be sized to any pixel value.

**Authors:** Brian McLeer and Lucius Creamer.

**Esri Community post:**
https://community.esri.com/t5/experience-builder-custom-widgets/what-s-new-widget/ba-p/1702352

The Calcite design integration is based on a community rework by
SunshineLuke90 in the thread above. The announcement-ID re-notification
system, the localStorage seen-state, and the settings layout are from the
original widget by the City of Grand Junction GIS Division.

## Features

- Bell icon with a red dot when there's a new announcement
- Click opens a popover anchored to the bell, or a centered modal
- Content is either Rich HTML pasted into the settings, or an external URL
- Red dot disappears once the user clicks, stays gone across sessions
- One-click **New ID** button in settings to re-notify all users
- Configurable Calcite icon (any name from the Calcite UI Icons set) with
  a live preview in settings
- Configurable icon size in pixels (12 to 64, with up/down arrows or
  direct entry); indicator dot scales with the icon
- Configurable popover placement (21 logical placements)
- Configurable icon and dot colors via Calcite color pickers
- Optional notification feed (1.2.0): point the widget at a public hosted
  table in ArcGIS Online or ArcGIS Enterprise and every app shows new
  messages on its next check, with no republish
- Feed messages have a type (what's new, info, maintenance, outage), an
  optional start and end time, and can target all apps, internal or
  external apps, or a list of app tags
- Urgent feed messages can open the panel by themselves, once per user,
  and the bell takes the Calcite warning or danger color during
  maintenance or an outage
- Feed text is sanitized before display, and the widget falls back to its
  own content if the table cannot be reached
- Pure client-side. No backend is needed unless the feed is used, and
  then only a read-only hosted table

## Notification feed

The widget's own content is saved in each app, so changing it means
editing and republishing that app. The feed is for messages that have to
reach many apps at once. Add a row to one hosted table and every app
whose widget points at it shows the message within a few minutes.

Host the table somewhere that stays up when the apps' own servers are
down. A table in ArcGIS Online keeps working through an ArcGIS Enterprise
upgrade, which is when a maintenance notice matters most.

The table fields, the settings and the behavior are documented in
[`whats-new/README.md`](whats-new/README.md#notification-feed). Apps that
leave the feed URL blank behave exactly as they did before 1.2.0.

## Repo layout

```
whats-new-widget/
├── README.md            <- this file (GitHub landing page)
├── LICENSE              <- Apache-2.0
├── .gitignore
├── publish.ps1          <- automation script (see below)
└── whats-new/           <- the actual widget (drops into your-extensions/widgets)
    ├── package.json
    ├── package-lock.json
    ├── manifest.json
    ├── config.json
    ├── icon.svg
    ├── README.md        <- install + usage guide that travels with the widget
    ├── LICENSE
    ├── .gitignore
    ├── .npmignore
    └── src/
        ├── config.ts
        ├── calcite-elements.d.ts
        ├── runtime/
        │   └── widget.tsx
        ├── setting/
        │   └── setting.tsx
        └── shared/
            ├── beacon.ts    <- anonymous usage telemetry
            └── feed.ts      <- notification feed reader and sanitizer
```

## Install (end-users)

Grab the latest `whats-new.zip` from the
[Releases](../../releases) page (or from the Esri Community post above),
extract it, and drop the `whats-new/` folder into your EB install at
`client/your-extensions/widgets/whats-new/`. Then run `pnpm install` in the
`client` folder and restart.

Full install steps and troubleshooting are in
[`whats-new/README.md`](whats-new/README.md).

### The release zip and the editor shims

The zip is the widget only. The Visual Studio type shims in the repo (`whats-new/src/calcite-elements.d.ts`, `whats-new/src/exb-editor-shims.d.ts`, `whats-new/src/vendor-shims.d.ts`) are left out on purpose: their ambient `declare module` blocks are not file-scoped and would rewrite the react, jimu and esri types for every other widget in your `your-extensions` folder.

If you clone the repository instead of using the zip, delete `whats-new/src/calcite-elements.d.ts` and the other shim files listed above before building; nothing else depends on them.

## Publishing updates (Brian)

The automation script `publish.ps1` syncs the latest widget files from the
EB folder into this repo's `whats-new/` subfolder, commits, and pushes to
GitHub. Optionally cuts a tagged release with a downloadable zip.

```
# Normal code update
powershell -ExecutionPolicy Bypass -File .\publish.ps1

# Code update plus a new release
powershell -ExecutionPolicy Bypass -File .\publish.ps1 -Release v1.2.0
```

First run auto-creates the GitHub repo via `gh` CLI. Subsequent runs just
push. The script reads from
`C:\arcgis-experience-builder-1.22\client\your-extensions\widgets\whats-new`.
Edit the three variables at the top of `publish.ps1` if any of that changes.

## Version compatibility

Built and tested on Experience Builder Developer Edition 1.22 (Maps SDK for
JavaScript 5.2.0). EB 1.20 and 1.21 should also work (same React 19
boundary). EB 1.18 and earlier are not supported.

<!-- exb-i18n:languages -->
## Languages

The widget follows the Experience Builder app language: the ArcGIS profile language, the browser, `?locale=xx` in the URL, or the Language Switcher widget. Interface text lives in `src/runtime/translations/default.ts` (and `src/setting/translations/default.ts` for the settings panel), with language files for all 39 Experience Builder locales made by [exb-i18n-kit](https://github.com/brianmcleer/exb-i18n-kit).

- Esri's own Experience Builder translations are used first, so shared words match the out-of-the-box widgets.
- Other strings come from the kit's shared translation memory. Machine translations are marked for review.
- Anything not translated yet shows in English.
- Coverage per language: `whats-new/i18n/STATUS.md`.
- To fix a translation for every widget that uses it, open a pull request on `memory/<locale>.json` in exb-i18n-kit.

## License

Apache-2.0. See [LICENSE](LICENSE).
