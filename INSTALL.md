# Install Loophole with an agent

```text
Install Loophole in my game using https://github.com/mrsukeruton/loophole-game-plugin/blob/main/INSTALL.md
```

Loophole adds a small badge to a browser game. Players who opt in can show the game and their playtime on their public status. The game title links back to the playable page. The creator keeps hosting the game.

## For the creator

1. [Add a game](https://loophole.network/creator/new). Sign in, enter the title and choose **Get plugin**. Already have a snippet? Find it in [Manage games](https://loophole.network/creator).
2. Choose **Copy for agent** on the game and paste the instruction into your coding agent. It includes the one line of HTML made for your game. No password or account access is needed.
3. Publish the game and visit its final public address first. Loophole uses the first page it verifies as the Play link. Once the game shows **Installed** in Manage games, **Share your game** copies that link.

## For the agent

- Use the complete snippet supplied by the creator for this game. If it’s missing, ask them to copy it from Manage games. Never invent an ID or reuse another game’s snippet.
- Put the line once in the playable page’s initial HTML, preferably just before the closing head tag. Keep its address and attributes intact. Use a static or server-rendered page so it appears in View Page Source. Keep it off unrelated pages.
- If the same snippet is already there, leave it alone. Check with the creator before replacing a different Loophole snippet. Leave gameplay and styling alone.
- Run the usual build and check the HTML for exactly one matching snippet. Report the changed file and verification result. Publish only if the creator asks. Avoid opening public preview deployments before the intended Play link.

## What players see and share

The badge checks the public game page with Loophole. The check uses the site origin, page path, game ID and public installation marker. The hosted plugin updates on the next page load.

Players can tap the badge to connect or disconnect. Players who opt into auto-connect can start a session on verified games without a prompt when their browser permits it. A connection is specific to the game. The game does not receive the player’s Loophole account cookie.

While connected, the game checks in with a game-specific authorization, tab identifier and activity state. Loophole keeps each game’s timer running in the background until the last tab for that game closes or leaves the page. Duplicate tabs count once. A browser that stops checking in expires after 30 minutes.

Players can hide their activity for one game or all games. Playtime still accrues privately until they disconnect. Sharing again includes that time. See [sharing settings](https://loophole.network/account#sharing) and [privacy](https://loophole.network/privacy).

## If the badge doesn’t appear

Use a public HTTPS page that allows external scripts. A host such as Vercel or GitHub Pages works without a custom domain. Check the page source and the site’s content security policy. If needed, use **Check installation manually** in Manage games. To change an existing Play link, publish the same snippet at the new address and use **Game settings → Change Play link**.
