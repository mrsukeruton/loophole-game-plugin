# Loophole plugin for interactive sites and games

Add one line of HTML so visitors can share a live link to your experience. A small Loophole badge sits in the bottom-right corner. You host the page, visitors choose whether to connect, and plugin updates arrive on the next page load.

[Add an experience](https://loophole.network/creator/new) · [Manage experiences](https://loophole.network/creator) · [Read the source](src/v4.ts)

## Install with an agent

```text
Install Loophole on my site using https://github.com/mrsukeruton/loophole-game-plugin/blob/main/INSTALL.md
```

If you already have a snippet, **Copy for agent** in [Manage experiences](https://loophole.network/creator) includes it in that instruction.

## Install by hand

1. [Add an experience](https://loophole.network/creator/new). Enter a title. Choose **Interactive site** for a map, drawing tool or other interactive page, or **Game** for a browser game. Choose **Get plugin**.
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

## Check the installation

- **Waiting for install?** Make sure the page opens without signing in. Check for the script in **View page source**. Loophole reads the initial HTML, so a script added later by JavaScript won’t verify. Try **Check installation manually** in Manage experiences.
- **Missing badge?** Use a public HTTPS page that allows external scripts. Vercel and GitHub Pages work without a custom domain. Localhost and isolated sandbox previews won’t work. If you use a content security policy, allow `https://loophole.network` for scripts, connections and the logo image.
- **Wrong public link?** Loophole links to the first verified page. Publish the same snippet on the intended page. Under **Experience settings**, choose **Change public link**.

## What runs on the page

The [browser code](src/v4.ts) has no runtime dependencies. It loads the badge and checks installation using the experience ID, public install marker and page path. The browser supplies the origin. Use a public path without personal details.

The plugin checks for a saved connection. On a top-level page it can also check for a separate Loophole auto-connect cookie if the visitor enabled **Auto-connect on this browser** in [their account](https://loophole.network/account#sharing). The recognition request uses the same installation details. The site never receives the Loophole account cookie or player identity. If third-party cookies are blocked, visitors can use the badge to connect.

Once connected, the plugin sends an experience-specific grant, experience ID, path, random tab ID, sequence number and activity state. These requests omit cookies, referrers, query strings and fragments. Connections use local storage at the site root or session storage on a subpath.

Visitors can turn sharing off globally or per experience. Time continues to accrue privately until they disconnect. Sharing again includes that time. Each open experience keeps counting in the background. Duplicate tabs share one clock. Leaving the last tab sends a stop event. Loophole expires a session after 30 minutes without a check-in.

The original Kansō integration uses the same script. Its two fixed home pages skip the installation check and wait for Play before starting recognition or reporting a session. Existing browser connections still work.

## Build and compare

To work on the plugin, use Node.js 22.18+ with built-in TypeScript support and npm. Run these commands from the repository root.

```sh
npm ci --ignore-scripts
npm test
npm run compare
```

The [tests](tests/widget.test.ts) run the built script against a simulated page offline. [Compare](scripts/compare.mjs) downloads [the hosted v4 script](https://loophole.network/l/v4.js) as data, prints both SHA-256 hashes and checks for a byte-for-byte match.
