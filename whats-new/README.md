# What's New widget (Experience Builder 1.22)

A notification-bell widget for ArcGIS Experience Builder that announces new
features or updates to users. Tiny bell, red dot, click to reveal the
announcement, dot disappears once the user has seen it. When the next
update is published, the dot returns for everyone on their next visit.

The widget uses the Calcite Design System for the popover and dialog
(`calcite-popover`, `calcite-dialog`, `calcite-icon`), so positioning,
theming, RTL, and accessibility behavior come from Calcite for free. The
bell itself is a small custom button so the icon can be sized to any
pixel value, which `calcite-action` does not allow.

## Credits

Authors: Brian McLeer and Lucius Creamer.

The Calcite design integration is based on a community rework by
SunshineLuke90 in the Esri Community thread:
https://community.esri.com/t5/experience-builder-custom-widgets/what-s-new-widget/ba-p/1702352

The announcement-ID re-notification system, the localStorage seen-state,
and the settings layout are from the original widget by the City of Grand
Junction GIS Division.

## Folder layout

```
whats-new/
├── package.json
├── package-lock.json
├── manifest.json
├── config.json
├── icon.svg
├── README.md
├── LICENSE
├── .gitignore
├── .npmignore
└── src/
    ├── config.ts
    ├── calcite-elements.d.ts    <- TypeScript types for Calcite web components
    ├── runtime/
    │   └── widget.tsx
    ├── setting/
    │   └── setting.tsx
    └── shared/
        ├── beacon.ts            <- anonymous usage telemetry
        └── feed.ts              <- notification feed reader and sanitizer
tests/
    ├── helpers/load.cjs         <- loads the TypeScript with the client's own TypeScript
    ├── feed.test.cjs            <- feed URL checks, message selection, cancel and error codes
    └── source.test.cjs          <- translation keys and accessibility checks
```

Run the tests from the widget folder (no packages to install; they use the
TypeScript that ships in the Experience Builder client):

```
node --test "tests/*.test.cjs"
```

## Install

1. Drop the `whats-new/` folder directly into your Experience Builder
   install at:
   ```
   client/your-extensions/widgets/whats-new/
   ```
   The `manifest.json` must sit directly inside that path, **not** nested
   a second level deep like `widgets/whats-new/whats-new/manifest.json`.
   Nesting is the most common cause of a widget not registering. See the
   troubleshooting section below if you hit it.

2. In the `client` folder, run `npm install`. This is the standard EB
   step that picks up dependencies for any widget under `your-extensions`.
   The What's New widget itself ships with no direct dependencies (it uses
   Calcite components already bundled with Experience Builder), but
   running `npm install` keeps the EB tooling happy and resolves any
   peer libraries.

3. Restart the client build (`npm start`).

4. In the Experience designer, the widget appears under "Custom" as
   **What's New**.

### The release zip and the editor shims

The zip is the widget only. The Visual Studio type shims in the repo (`whats-new/src/calcite-elements.d.ts`, `whats-new/src/exb-editor-shims.d.ts`, `whats-new/src/vendor-shims.d.ts`) are left out on purpose: their ambient `declare module` blocks are not file-scoped and would rewrite the react, jimu and esri types for every other widget in your `your-extensions` folder.

If you clone the repository instead of using the zip, delete `whats-new/src/calcite-elements.d.ts` and the other shim files listed above before building; nothing else depends on them.

## How the unseen dot works

Each user's view state is stored in `localStorage` under
`whatsnew:<widgetId>:seen`. The stored value is the current
`announcementId`.

- On render, the widget compares the stored ID to the configured
  `announcementId`. If they differ (or nothing is stored), the dot shows.
- Clicking the bell writes the current `announcementId` to localStorage
  and hides the dot.
- To re-notify everyone, **bump the Announcement ID** in the widget
  settings. The settings panel has a **New ID** button that drops in a
  timestamp in `YYYY-MM-DD-HHMM` format and shows a "Last published" date
  below the field.

The override **Always show dot** keeps the dot visible permanently, useful
if you want a static "news / help" affordance instead of a one-time
notification.

## Notification feed

The widget's own content is saved in each app, so changing it means editing
and republishing that app. The notification feed is for messages that have to
reach many apps at once, such as planned maintenance or an outage. Messages
live in one shared hosted table. Every app whose widget points at the table
shows a new message on its next check, with no republish.

Host the table somewhere that stays up when the apps' own servers are down.
A table in ArcGIS Online keeps working through an ArcGIS Enterprise upgrade.

### Table

A hosted table shared with everyone, with editing turned off. The owner and
administrators can still edit rows from the item's Data tab or by script.

| Field | Type | Use |
|---|---|---|
| `msg_id` | text | Unique id. A new id re-notifies every user. |
| `title` | text | Short headline. |
| `body` | text | Plain text or simple HTML. |
| `msg_type` | text | `whatsnew`, `info`, `maintenance` or `outage`. |
| `start_time` | date | Optional. Hidden before this time. |
| `end_time` | date | Optional. Hidden after this time. |
| `audience` | text | `all`, `internal` or `external`. Blank means all. |
| `apps` | text | Comma list of app tags. Blank means every app. |
| `popup` | integer | `1` opens the panel by itself, once per user. |
| `active` | integer | `1` to show, `0` to hide without deleting the row. |

### Settings

- **Feed table URL.** The table's REST URL, ending in `/FeatureServer/0`.
  Blank turns the feed off. **Test** reads the table and reports how many
  messages the app would show.
- **This app is.** Internal or External, matched against a message's
  `audience`.
- **App tag.** A short name for the app (for example `city-map`), matched
  against a message's `apps` list.
- **Check every (minutes).** How often an open app looks for new messages.
  Default 5. `0` checks only on load.
- **Let urgent messages open by themselves.** Honors the `popup` field.
- **Color the bell for maintenance and outages.** Uses the Calcite warning
  and danger colors while such a message is active.

### Behavior

- Feed messages show above the widget's own content, most urgent first.
- The dot shows when the user has not seen a feed message or the current
  announcement. Seen feed ids are stored in `localStorage` under
  `whatsnew:<widgetId>:feedseen`.
- If the table cannot be reached, the widget keeps what it already has and
  shows its own content. Nothing breaks.
- With a feed URL set and the widget's own content left blank, the widget
  runs on feed messages alone.
- Feed text is not trusted. It is sanitized to simple formatting tags and
  web, mail and phone links before display. Keep the table read only for the
  public all the same.
- ArcGIS Online also checks text fields when a row is saved and rejects the
  edit when it finds HTML it does not allow ("unsafe html content", error
  1006). Keep message bodies to plain text or basic tags: `<p>`,
  `<strong>`, `<em>`, `<ul>`, `<ol>`, `<li>`, `<br>` and `<a>`. For
  a sub-heading use a bold paragraph, `<p><strong>What to expect</strong></p>`,
  instead of a heading tag.
- The table is public, so anyone can read every row straight from the
  service, including messages aimed only at internal apps. Audience and app
  tags decide where a message shows, not who can read it. Keep anything
  sensitive out of the feed.
- A feed check that is still running is cancelled when a newer one starts or
  the widget closes. The settings **Test** button reports failures in the
  author's language (not shared publicly, timed out, unreachable, or the
  server's error code).

## Content modes

**Rich HTML.** Paste HTML directly into the settings textarea. Rendered
with `dangerouslySetInnerHTML`. Admin-authored, not user-submitted.

**External link.** Point at any URL.
- With **Open in new tab** off, the URL loads in an iframe inside the
  popover/dialog. Note that sites with `X-Frame-Options: DENY` or a
  `frame-ancestors` CSP will render blank. If the panel is empty, switch
  to "new tab" or use Rich HTML.
- With **Open in new tab** on, clicking the bell opens the URL in a new
  tab and immediately marks the announcement seen. No panel is rendered.

## Display modes

- **Popover.** `calcite-popover` anchored to the bell. Width is
  configurable via the `Content width` field. Placement is configurable
  via the `Popover placement` dropdown (auto, top, bottom-end,
  leading-start, etc., using Calcite's full set of logical placements).
- **Modal.** `calcite-dialog` centered overlay with a backdrop, sized
  medium. Better for longer announcements or embedded iframes.

## Icon

The bell glyph can be any icon name from the Calcite UI Icons set. See
https://developers.arcgis.com/calcite-design-system/icons/ for the full
icon list. Paste the exact name shown on that page into the **Icon**
field in the widget settings (e.g. `bell`, `bell-f`, `chevron-right`).

The settings panel shows a live preview next to the field as you type.
If the preview goes blank, the name is not recognized. Default is
`bell-f` (filled bell).

### Icon size

The **Icon size (px)** field next to the icon name takes any pixel value
between 12 and 64 (default 24). Use the up/down arrows or type a number
directly. The preview swatch in settings resizes to match, so you can see
the exact size before saving. The indicator dot scales proportionally
with the icon (about 32% of the icon size, with an 8px minimum so it
stays visible at small sizes).

## Accessibility

The bell button has an `aria-label` that includes the unseen state, plus
`aria-haspopup` and `aria-expanded` tied to the popover or dialog. The
indicator dot is `aria-hidden` so screen readers do not announce it
separately. `calcite-popover` and `calcite-dialog` provide the
appropriate dialog roles and focus trapping while open. Escape closes
both modes; the button is keyboard accessible with a visible focus ring.
New notifications are announced through a polite live region, since the
red dot alone is visual only, and the settings **Test** result is announced
the same way. Muted text uses the Calcite muted text color (4.5:1 contrast).

## Usage telemetry

This widget records anonymous usage counts and errors so the GIS Division can see which widgets and versions are in use and which errors users hit. It records the app id and title, widget name and version, the action name, a truncated error message, the site host name and browser family. It never records usernames, coordinates, addresses, attribute values or URLs with query strings. Where the data goes: on page load the widget asks the app's portal for a public item tagged `exb-beacon-sink` and posts to that table. If your portal has no such item, nothing is sent anywhere. To turn it off for an app, set `"telemetry": false` in the widget's config, or users can enable Do Not Track in their browser. The shared module is `src/shared/beacon.ts`.

## Troubleshooting

### `<name> is duplicated` on `npm start`

Experience Builder is seeing two copies of the widget. A single,
correctly placed copy can't duplicate itself, so a second copy is sitting
somewhere in the install.

Check in this order:

1. **Nested folder.** The most common cause. The `manifest.json` must sit
   directly inside `widgets/whats-new/`, not at
   `widgets/whats-new/whats-new/`. Common when a zip is extracted into a
   folder that already has the widget's name.
2. **Leftover folder** from an earlier build, including any `-copy`
   suffix or an old folder under a previous name if the widget was
   renamed.
3. **Stale compiled build.** Stop the client server, delete the matching
   folder under `client\dist\widgets\whats-new`, then start again.

If removing one copy makes the widget disappear from EB's Entrypoint list
entirely, the copy that remains is nested too deep. Move it so the
manifest sits directly inside the widget folder.

## License

Apache-2.0. See [LICENSE](LICENSE).
## Localization verification

The October 2026 i18n pass connects local UI helpers, messages and metadata to the app locale and uses the app locale for date/number formatting. Existing units, currencies and configured format options are preserved. Translation files use Esri wording, shared memory and English fallbacks; machine translations still need language review. Catalog coverage is separate from UI coverage. Changes were checked with the widget’s Experience Builder webpack build and compared against its existing TypeScript diagnostics. Test runtime, settings, accessibility text and locale switching in your target languages.
