# Loophole game plugin

Give players a live status that links back to your browser game. One script adds a small Loophole badge in the bottom-right corner. Players decide whether to share. The hosted script picks up updates on the next page load.

[Get your plugin](https://loophole.network/creator/new) · [Install with an agent](INSTALL.md) · [Read the source](src/v4.ts)

## Install with an agent

```text
Install Loophole in my game using https://github.com/mrsukeruton/loophole-game-plugin/blob/main/INSTALL.md
```

If you already have a game in [Manage games](https://loophole.network/creator), **Copy for agent** includes your snippet in the same line.

## Install by hand

1. [Add a game](https://loophole.network/creator/new). Sign in, enter the game name and choose **Get plugin**.
2. Choose **Copy snippet**. Paste the whole line once before `</head>` in the playable page’s HTML.
3. Publish and visit your game at its public HTTPS address. Once it shows **Installed** in [Manage games](https://loophole.network/creator), choose **Share your game** to copy the Play link.

The first page Loophole verifies becomes the Play link. Open the final URL first if you use preview deployments. Vercel, GitHub Pages and other public hosts work without a custom domain.

<details>
<summary>What the snippet looks like</summary>

Use the generated line for your game. The placeholders below illustrate where the game ID and public install marker go.

```html
<script defer src="https://loophole.network/l/v4.js?game=GAME_ID" data-lh-project="GAME_ID" data-lh-token="INSTALL_MARKER" referrerpolicy="no-referrer"></script>
```

Each game needs its own tag and a distinct public hostname or path. Query strings and fragments don’t distinguish games.

</details>

## Install with an agent

Choose **Copy for agent** in [Manage games](https://loophole.network/creator) and paste it into your coding agent. It includes your game’s snippet and the [installation guide](INSTALL.md). Or start with this instruction.

```text
Install Loophole on my game’s playable page using the GitHub guide.
https://github.com/mrsukeruton/loophole-game-plugin/blob/main/INSTALL.md
Ask me for the game’s snippet if you need it.
```

## Check the installation

Players can enable **Auto-connect on this browser** in [their account](https://loophole.network/account#sharing) once. Visiting the verified game then connects them automatically where the browser permits it. The badge also lets players connect manually or disconnect. Sharing can be turned off globally or per game.

- **Waiting for install?** Open the game while signed out of your hosting service. Check that the script is in **View page source**. Loophole reads the initial HTML, so a script added later by JavaScript won’t verify. Try **Check installation manually** in Manage games.
- **Missing badge?** Use a public HTTPS page that allows external scripts. Localhost and isolated sandbox previews won’t work. If you use a content security policy, allow `https://loophole.network` for scripts, connections and the logo image.
- **Wrong Play link?** Publish the same snippet on the intended page. Under **Game settings**, choose **Change Play link**.

## What runs on the page

The [browser code](src/v4.ts) has no runtime dependencies. It loads the badge and checks the installation before a player connects. That check sends the game ID, public install marker and page path to Loophole. The browser supplies the origin. Use a public game path without personal details.

The plugin first looks for a saved connection. On a top-level game page without one, it can check for a separate, optional Loophole auto-connect cookie. This request sends the same game details to the recognition endpoint. The game never receives the account cookie or player identity. If third-party cookies are blocked, players can click the badge instead.

Once connected, the plugin sends a game-specific grant, game ID, path, random tab ID, sequence number and activity state. These requests omit cookies, referrers, query strings and fragments. The connection is stored in local storage at the site root or session storage for a game on a subpath.

Turning off sharing hides public activity and keeps recording playtime privately until the player disconnects. Turning it back on includes that time. Each open game keeps counting in the background. Duplicate tabs share one clock. Leaving the last tab sends a stop event. Loophole expires a session after 30 minutes without a check-in.

The original Kansō integration uses the same script. Its two fixed home pages skip the installation check and wait for Play before starting recognition or reporting a session. Existing browser connections still work.

## Build and compare

To work on the plugin, use Node.js 22.18+ with built-in TypeScript support and npm. Run these commands from the repository root.

```sh
npm ci --ignore-scripts
npm test
npm run compare
```

The [tests](tests/widget.test.ts) run the built script against a simulated game page offline. [Compare](scripts/compare.mjs) downloads [the hosted v4 script](https://loophole.network/l/v4.js) as data, prints both SHA-256 hashes and checks for a byte-for-byte match.
