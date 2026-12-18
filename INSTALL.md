# Install Loophole with an agent

```text
Install Loophole on my site using https://github.com/mrsukeruton/loophole-game-plugin/blob/main/INSTALL.md
```

Loophole adds a small badge to an interactive site or browser game. Visitors who opt in can share the title and time spent on their public status. The title links directly to the page you host.

## For the creator

1. [Add an experience](https://loophole.network/creator/new). Enter the title, choose **Game** or **Interactive site**, then choose **Get your snippet**. Already have a snippet? Find it in [Manage experiences](https://loophole.network/creator). If players already opened your page on Loophole, choose **Claim this experience** on its Loophole page instead, so its players and history stay with it.
2. Choose **Copy for agent** and paste the instruction into your coding agent. It includes your one line of HTML. Your agent needs no password or account access.
3. Publish the page and visit its final public address first. Loophole links to the first page it verifies. Once the experience shows **Installed** in Manage experiences, **Share your experience** copies that link.

## For the agent

- Use the complete snippet supplied by the creator for this experience. If it’s missing, ask them to copy it from Manage experiences. Never invent an ID or reuse another experience’s snippet.
- Put the line once in the interactive page’s initial HTML, preferably just before the closing head tag. When the creator is claiming a page that’s already on Loophole, use that exact page address. Keep its address and attributes intact, including the `game` parameter for interactive sites. Use a static or server-rendered page so the snippet appears in View Page Source. Keep it off unrelated pages.
- If the same snippet is already there, leave it alone. Check with the creator before replacing a different Loophole snippet. Preserve the page’s behavior and styling.
- If the creator asks to verify without the badge, don’t add the script. Publish the `loophole:verify` tag or the `/.well-known/loophole.txt` file exactly as Manage experiences shows it. See [Verify without the badge](README.md#verify-without-the-badge).
- Run the usual build and check the HTML for exactly one matching snippet. Report the changed file and verification result. Publish only if the creator asks. Avoid opening public preview deployments before the intended public URL.

## What visitors see and share

The badge checks the published page with Loophole using the site origin, page path, experience ID and public installation marker. The hosted plugin updates on the next page load.

Visitors can tap the badge to connect. Once connected, it opens a small Loophole menu with online friends, screenshots and **Disconnect**. Your page can’t read that menu. Visitors who opt into auto-connect can start a session on verified pages without a prompt when their browser permits it. A connection is specific to the experience. The site does not receive the visitor’s Loophole account cookie.

While connected, the plugin checks in with an experience-specific authorization, tab identifier and activity state. The clock stops when the last tab for that experience closes or leaves the page, or after 5 minutes without activity in the tab. It starts again on the next input. The plugin notes only when the last activity happened, never what it was. Duplicate tabs count once.

Visitors can hide their activity for one experience or all of them. Time still accrues privately until they disconnect. Sharing again includes that time. See [sharing settings](https://loophole.network/account#sharing) and [privacy](https://loophole.network/privacy).

## If the badge doesn’t appear

Inside Loophole’s own player the plugin adds no badge, because the player shows one already. Check the page on its own address.

Use a public HTTPS page that allows external scripts. Vercel and GitHub Pages work without a custom domain. Check the page source and the site’s content security policy. If needed, use **Check installation manually** in Manage experiences. To change the public link, publish the same snippet at the new address and use **Experience settings → Change public link**.
