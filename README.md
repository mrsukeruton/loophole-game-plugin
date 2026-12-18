# Loophole plugin for interactive sites and games

Add one line of HTML so visitors can share a live link to your experience. A small Loophole badge sits in the bottom-right corner. You host the page, visitors choose whether to connect, and plugin updates arrive on the next page load.

[Add an experience](https://loophole.network/creator/new) · [Manage experiences](https://loophole.network/creator) · [Read the source](src/v4.ts)

## Install with an agent

```text
Install Loophole on my site using https://github.com/mrsukeruton/loophole-game-plugin/blob/main/INSTALL.md
```

If you already have a snippet, **Copy for agent** in [Manage experiences](https://loophole.network/creator) includes it in that instruction.

## Install by hand

1. [Add an experience](https://loophole.network/creator/new). Enter a title. Choose **Interactive site** for a map, drawing tool or other interactive page, or **Game** for a browser game. Choose **Get your snippet**.
2. Choose **Copy snippet**. Paste the whole line once before `</head>` in the HTML of the page you want to share.
3. Publish and visit the final public HTTPS address first. Once your experience shows **Installed** in [Manage experiences](https://loophole.network/creator), choose **Share your experience** to copy its link.

Sites get an **Open** button and an **Exploring** status. Games get **Play** and **Playing**. You can change the type in **Experience settings** without changing the snippet.

<details>
<summary>What the snippet looks like</summary>

Use the generated line for your experience. Both types use the same script. The `game` parameter is part of the existing plugin URL.

```html
<script defer src="https://loophole.network/l/v4.js?game=EXPERIENCE_ID" data-lh-project="EXPERIENCE_ID" data-lh-token="INSTALL_MARKER" referrerpolicy="no-referrer"></script>
```

Each experience needs its own snippet and a distinct public hostname or path. Query strings and fragments don’t distinguish experiences.

</details>

## Claim a page players already found

Players can paste any link into Loophole. If players already opened your page there, its Loophole page has no **Verified** badge yet. Choose **Claim this experience** on that page, sign in, and choose **Get the snippet to claim it**. Install that snippet on the same page address. Query strings and fragments don’t count. Once it verifies, the experience is yours and shows the **Verified** badge. Its link, players and play history stay with it, and it opens on your own site from then on.

## Verify without the badge

You can show a page is yours without running the plugin. Your listing still gets the **Verified** badge and your name, and people keep opening the page inside Loophole’s player.

1. [Add an experience](https://loophole.network/creator/new), or choose **Claim this experience** on a page players already found.
2. In [Manage experiences](https://loophole.network/creator), open **Don’t want the badge? Verify with a tag or a file**. Publish one of these with your own code:
   - A tag inside the page’s `<head>`:

     ```html
     <meta name="loophole:verify" content="YOUR_CODE">
     ```

   - A plain text file at `/.well-known/loophole.txt` on the same site, with the code on its own line. Use one line per experience.
3. Enter the page’s address and choose **Verify**. You can take the tag or file down afterwards.

Loophole reads the published HTML, so a tag added later by JavaScript doesn’t count. The file has to be served as `text/plain` from the same site as the page, without redirecting to another one. On hosts that keep many people’s pages under one name, use the tag.

If your page refuses to be shown in frames, its listing opens it on your own site. You can add the plugin at any time, using the snippet in Manage experiences.

## Check the installation

- **Waiting for install?** Make sure the page opens without signing in. Check for the script in **View page source**. Loophole reads the initial HTML, so a script added later by JavaScript won’t verify. Try **Check installation manually** in Manage experiences.
- **Missing badge?** Use a public HTTPS page that allows external scripts. Vercel and GitHub Pages work without a custom domain. Localhost and isolated sandbox previews won’t work. If you use a content security policy, allow `https://loophole.network` for scripts, connections, frames and the logo image. If frames are blocked, the badge menu opens in its own window and the notification dot doesn’t appear.
- **Badge missing inside Loophole?** Loophole’s own player already shows a badge, so the plugin doesn’t add a second one there. Verified experiences open on your site, where the badge appears as usual.
- **Wrong public link?** Loophole links to the first verified page. Publish the same snippet on the intended page. Under **Experience settings**, choose **Change public link**.

## What runs on the page

The [browser code](src/v4.ts) has no runtime dependencies. It loads the badge and checks installation using the experience ID, public install marker and page path. The browser supplies the origin. Use a public path without personal details.

The plugin checks for a saved connection. On a top-level page it can also check for a separate Loophole auto-connect cookie if the visitor enabled **Auto-connect on this browser** in [their account](https://loophole.network/account#sharing). The recognition request uses the same installation details. The site never receives the Loophole account cookie or player identity. If third-party cookies are blocked, visitors can use the badge to connect.

At rest the badge is the Loophole O with a live dot. Hovering it shows the visitor’s status. Clicking the connected badge opens a menu with the visitor’s name, their notifications, **Share via Loophole**, a screenshot button, a scrollable list of friends online and **Disconnect**. Share via Loophole copies a link to your experience’s Loophole page, so the frame may use the clipboard. The menu is a Loophole page in a frame, so your page can’t read names, friends or screenshots from it. It loads when the visitor opens it.

When the visitor takes a screenshot, the menu asks the browser to capture this tab, so the picture shows your page exactly as the visitor sees it. The plugin doesn’t read or change your page for it. The browser shows its own prompt. To let the menu check which tab was captured, the plugin sets the page’s [capture handle](https://developer.mozilla.org/docs/Web/API/MediaDevices/setCaptureHandleConfig) to the experience ID, visible to Loophole only. Before the capture, the menu asks the page to hide the badge and menu, and waits until they’re gone. Afterwards the plugin flashes the page white for a moment, like a camera. Loophole receives a screenshot only when the visitor chooses **Share**. Screenshots work in Chrome and Edge on a computer.

When the visitor has something new, such as a friend request, a small yellow dot appears on the badge. Loophole draws it in its own 14px frame, which stays hidden until it loads, so your page can’t tell whether it’s showing.

Once connected, the plugin sends an experience-specific grant, experience ID, path, random tab ID, sequence number and activity state. These requests omit cookies, referrers, query strings and fragments. Connections use local storage at the site root or session storage on a subpath.

Visitors can turn sharing off globally or per experience. Time continues to accrue privately until they disconnect. Sharing again includes that time. Duplicate tabs share one clock. Leaving the last tab sends a stop event. Loophole also ends a session after 5 minutes without a check-in.

The clock stops after 5 minutes without activity in the tab, in the background too, and starts again on the next input. While connected, the plugin listens for pointer, key, wheel, touch and controller activity and keeps only the time of the last one. It never reads, keeps or sends which key was pressed or where.

When the page is shown inside Loophole’s own player, the plugin adds no badge and sends nothing. It recognizes the player from the frame’s parent origin or the referrer.

The original Kansō integration uses the same script. Its two fixed home pages skip the installation check and wait for Play before starting recognition or reporting a session. Existing browser connections still work.

## Keep your site out of Loophole

Loophole’s player only opens pages that don’t have the plugin. It shows them as they are, with the site’s address and a link to open the original. It never changes, copies or hosts them. It never opens a page that sends `Content-Security-Policy: frame-ancestors` or `X-Frame-Options` to keep other sites from showing it.

To remove your site from Loophole, add this tag inside a page’s `<head>`, publish it, then enter that page at [loophole.network/opt-out](https://loophole.network/opt-out). It takes effect immediately for every page on that site.

```html
<meta name="loophole" content="opt-out">
```

## Build and compare

To work on the plugin, use Node.js 22.18+ with built-in TypeScript support and npm. Run these commands from the repository root.

```sh
npm ci --ignore-scripts
npm test
npm run compare
```

The [tests](tests/widget.test.ts) run the built script against a simulated page offline. [Compare](scripts/compare.mjs) downloads [the hosted v4 script](https://loophole.network/l/v4.js) as data, prints both SHA-256 hashes and checks for a byte-for-byte match.
