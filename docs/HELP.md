# Link Embedder help

Anyone with permission to install apps can add Link Embedder to a server. The bot replaces eligible new messages.

Choose [Easy install or Limited-permissions install](../README.md#install). Easy install requests Administrator and grants full server permissions, bypassing channel permission restrictions. Limited-permissions install requests only the permissions the bot needs. Preview availability still depends on the source platform.

The following step applies to Limited-permissions install.

## Private channel? One extra setup step.

The limited-permissions install link requests the permissions Link Embedder needs. Channel settings can still block them. For private channels, open the channel or category’s Permissions, select Link Embedder, and allow View Channel, Send Messages, Embed Links, Read Message History, Manage Messages, and Manage Webhooks. For threads, also allow Send Messages in Threads. Save, then run /permissions in the channel to check.

## Sharing links

Post a supported public HTTPS link in a text channel, voice-channel text chat, or active public thread under a text, forum, or media channel. Your surrounding text is preserved. Known tracking parameters are cleaned on supported routes, while functional IDs and playback parameters are retained. Wrap links in angle brackets, spoilers, or code to suppress previews. Message-level embed suppression is respected.

If the bot cannot safely replace a message, it leaves the original without sending a separate preview. Attachments, polls, pinned messages, thread starters, and other ineligible message types are left alone. Private, archived, locked, and announcement threads are excluded. Same-channel and same-thread replies show a small reply-context line above your text: an italic “Click to see message” link to the exact reply target, with a bold author mention when the human author is verified. Reply context never copies the target’s text. The author mention opens their profile and permits a notification on initial posting. Edits and NSFW updates do not notify them again. This is a linked reference, not a native Discord reply; the link stops working if its target is later deleted. Existing posts are not updated or backfilled.

Each message can show up to five supported-link previews, subject to Discord’s text and component limits. Additional links remain in your message without extra cards. If the replacement cannot safely fit, the original stays intact. Facebook photos, non-Reel videos, and posts require a single distinct supported link; combining one with another supported link leaves the original untouched. Facebook Reels do not have this single-link restriction.

## Channel permissions

Replacement requires the permissions listed in the setup step above. Threads also need View Channel and Manage Webhooks on their parent channel. Existing installations and channel overrides may need administrator updates. Administrator is not required. Permissions are checked for every event; the bot never escalates them itself.

Production scope uses empty `TEST_GUILD_ID` and `TEST_CHANNEL_IDS`. Optional test scope and legacy test aliases remain supported. Replacement accepts eligible messages in text channels, voice-channel text chats, and active public threads under text, forum, and media channels. Same-channel and same-thread replies show an italic “Click to see message” link to the original message, with a bold author mention when the human author is verified; inaccessible or cross-channel references are left untouched. Attachments, polls, pinned messages, messages that start threads or contain reactions/components, and unsupported channel types are left alone. DMs, bots, webhooks, system messages, and suppressed previews are ignored. Age-restricted channel labels do not classify media or guarantee safe previews. A user’s message can reopen an unlocked archived thread; the bot then checks its current active state. It does not explicitly join, unlock, or unarchive threads.

`PREVIEWS_DISABLED=yes` stops previews. The deprecated `REQUIRE_VERIFIED_SAFE_CONTENT=yes` alias also shuts down processing; it is not a content classifier. No automatic permission changes or first-use notices are implemented.

## Supported previews

**YouTube:** Regular videos (including `youtu.be` links) and Shorts stay in your original Discord message with the link unchanged. Discord handles those previews, and its normal Edit and Delete controls still work. If you share one alongside another link, the bot leaves the whole message alone. Playlists, `/live/` links, and Community posts (including photo posts) still get linked cards. The bot removes known tracking from those links and keeps timestamps and post selectors. Card details depend on available public metadata. Channel pages stay untouched.

Cards share the same layout.

With `REPOST_AS_AUTHOR=yes`, eligible messages are replaced through an author-style webhook. The replacement must be confirmed before deleting the original. If replacement is unavailable, the bot does not send a separate reply. Network ambiguity is handled conservatively to avoid deleting the only confirmed copy. Discord shows the APP badge. No extra “Reposted by Link Embedder” line is appended.

User prose is preserved. Known tracking parameters are removed from visible supported-card links while functional parameters are retained. Preview URLs may be canonicalized independently. Recognized content routes retain their required selectors; unresolved redirects, access parameters, and signed media are handled conservatively.

| Site | Preview approach |
| --- | --- |
| Amazon | Public metadata |
| Bluesky | [fxbsky.app](https://github.com/FxEmbed/FxEmbed) |
| Facebook | [facebed.com](https://github.com/facebed/facebed) and public metadata |
| Instagram | [oginstagram.com](https://github.com/seirenkr/OGInstagram) |
| Pinterest | Public metadata |
| Reddit | [vxreddit.com](https://github.com/dylanpdx/vxReddit) |
| Snapchat | Public metadata |
| ✅ Threads | [fzthreads.com](https://github.com/AvianJay/fzthreads) |
| TikTok | [tnktok.com](https://github.com/okdargy/fxTikTok) |
| Twitter | [fxtwitter.com](https://github.com/FxEmbed/FxEmbed) |
| ✅ UpScrolled | Public metadata |

Amazon cards use available public or matching native metadata for the title, description, and image. Store names are shown only when verified. Short shares resolve to clean product links. Missing product fields can trigger up to two refreshes, after one and two seconds; useful titles and images are retained. Metadata recovery allows one same-host 301 redirect from /dp/ASIN to /clp/the-same-ASIN, with matching identity and a real product title. Requests remain limited to eight seconds and 512 KiB. Further redirects, access challenges, and generic-shell images are rejected. Displayed product links keep /dp/. Availability varies by product and marketplace; Android and iOS sharing behavior has not been verified on real devices.

Operator-level `PROVIDER_SHARING_APPROVED=yes` enables the listed documented helpers after approval of the recipients in [PRIVACY.md](PRIVACY.md). Installers should see the privacy/help disclosure. Platform overrides use `PLATFORM_MODE=card|native|off|<listed helper>`. Native-only modes other than Amazon are left untouched in replacement mode. Legacy reply mode remains available in code but is not the requested replacement-only deployment behavior.

Facebook public photo, video, Reel, and post cards use Facebed and public metadata. Generic login or unavailable responses leave the original message untouched. No Facebook login is used. Captions and post text preserve the first 300 Unicode code points, with an ellipsis only when longer. Normal post text appears above images; photo, video, and Reel captions appear below media. Required content IDs and signed media URLs are preserved while optional tracking is removed. Unknown author handles are omitted rather than guessed.

Reddit website-only posts show the actual clickable destination URL without an arrow or thumbnail gallery. Crossposts can reuse the original video through the approved Reddit helper while retaining crosspost attribution. A link to the video page is shown when playable media cannot be obtained. Availability of Reddit video playback is not guaranteed.

Reddit supports text posts, external links, images, galleries, native video/GIF, crosspost video, redd.it links, and recognized /s/ shares. Supported repost URLs remove nonempty utm_* query keys case-insensitively. Visible short links are retained; card destinations resolve to canonical post URLs when available. m.reddit.com links, comment-specific URLs, and app deep links are unsupported. Visible fragments remain. Android and iOS share variants have not been verified on real devices, and provider availability can change.

## Card layout

Unavailable-preview notices use one short sentence without extra instructions to open the link. Custom cards use bold linked titles in regular card text, no decorative title arrows, the author directly below the title, and a divider above the footer. Cards prefer the original title when available. Examples include Instagram post, Twitter post, and Bluesky post cards, with specific types such as Instagram Reel, Snapchat Story, and Snapchat Spotlight. Platform colors identify the card; Instagram uses #E1306C. Discord controls final media sizing; there is no supported arbitrary width/height setting.

Display names are bold and handles are plain, without mentions. Reddit uses a bold r/subreddit beside a plain u/username below the title. Reddit community links show a distinct custom name above the subreddit handle when available; otherwise the linked handle appears only once. Missing author data is omitted. Cards omit engagement counts, dates, author portraits, and provider buttons. The platform footer includes a fixed-label Link Embedder profile hyperlink rather than a mention; the visible name does not depend on Discord resolving a user in forwarded messages. Profile navigation still depends on the Discord client.

Bluesky uses the same card layout as Twitter: a linked post title, bold display name with plain handle, full main text before the media gallery, text-only quotes below media showing up to 300 Unicode characters, followed by an ellipsis only when longer, and the platform footer. No author avatar, engagement counts, or extra action buttons are added. Main videos may use the approved helper’s pds-cache.fxbsky.app public DID/CID route; Discord retrieves that media. This does not guarantee playback or reproduce Twitter-only features such as Spaces.

Bluesky media and playback depend on the provider and Discord client. An external-link post may show a thumbnail, but its separate outbound destination is not guaranteed.

Instagram accepts canonical and username-prefixed post/reel links, legacy TV links, and carousel slide selection. If OGInstagram is unavailable, an exact matching public Discord preview may supply an allowed Instagram/Meta CDN thumbnail and text; otherwise the card links to the original with an unavailable notice. Instagram profile links are left untouched. Individual Story links and highlights receive linked unavailable cards without helper requests or login access. Instagram audio pages and account Stories pages are ignored.

Media normally appears above the caption. Captions show the first 300 Unicode characters, with an ellipsis appended only when longer. Twitter, Threads, and Bluesky use full main-post text above any available media; supplied quoted text is indented below the media and limited to the first 300 Unicode characters, with an ellipsis appended only when longer. No separate quote link is added. A linked Space section may appear inside a Twitter post; direct Spaces and Lists have linked resource cards. Twitter Community links are left untouched. Their titles, availability, and audio are not invented. Threads without usable metadata uses a linked unavailable-card layout. The total Discord text budget can still prevent creation of an oversized custom card.

## Manage a repost

On new tracked cards, use **⋯** in the top-right corner of the card, or open the recorded repost’s **Apps → Manage Post** command. The private panel shows action buttons without a heading. The controls apply to the whole repost, including posts containing several cards. Existing messages are not bulk updated. **Mark NSFW** is blue and available to anyone with channel access. **Delete Post** is red and only shown to the original sender; ownership is checked again before deletion. There is no custom Dismiss button, first-use channel notice, or DM.

Mark NSFW adds spoilers to supported custom-card media, not captions or links, and does not age-restrict the channel. The original poster can use **Remove spoiler** to uncover that media in place; other users cannot remove spoilers. Native previews are not covered by that control. Deleting removes the repost and does not restore the original. Unrecorded originals, old companion replies, and reposts without ownership records cannot be managed through the command.

## Troubleshooting and privacy

If nothing happens, check effective channel permissions, message eligibility, suppression, and provider availability. Cooldowns can skip rapid posts. This website is not a live uptime monitor. Missing or login-restricted media may show a linked unavailable card; the bot never bypasses access restrictions.

Ownership records contain IDs, not message bodies or tokens. Old unrecorded reposts need moderator help. See [Privacy](../src/website/pages/privacy.html) for retention and provider details, and [Contact](../src/website/pages/contact/contact.html) for support. Do not send tokens, private links, or other secrets.

### Provider behavior

Pinterest uses the shared large-image card, red accent, linked pin title, and standard attribution/footer. Only pinterest.com/pin/numeric-ID URLs are supported. Public HTML requests retain the eight-second/512 KiB bounds and reject redirects; matching Discord previews can supply allowed i.pinimg.com images. Private or unavailable pins show a fallback. Pin.it, boards, profiles, and video playback are not supported. Local implementation is awaiting live verification.

## Managing reposts: reference

Ownership is stored in `data/repost-owners.json` as repost, original-author, server, channel, and webhook IDs only. No message text or webhook tokens are stored. Writes are atomic and complete before deleting the original. Keep this directory on persistent host storage and back it up privately; never commit it. Records remain until managed deletion, rollback, or an operator-verified deletion request. A missing record denies management; a corrupt store stops startup. Capacity is 10,000 records; reaching it preserves originals instead of silently evicting owners.

## Privacy and resource limits: reference

See [PRIVACY.md](PRIVACY.md) for data handling. Message bodies, URLs, and tokens are not logged. Repost ownership IDs are stored as described above. Message caching is disabled. Guild-scoped in-memory message IDs expire after ten minutes (max 1,000 per guild), channel cooldowns after three seconds, and burst timestamps after one minute. Idle guild state expires after ten minutes when another event is processed. Global state is capped at 10,000 guilds; additional uncached guilds are skipped while the cap is full. These controls are isolated between servers.

Messages can show up to five distinct supported-link previews within Discord’s payload limits. Rate limits are one response per channel every three seconds and twenty responses per server per minute. Excess messages are skipped rather than queued. State resets on restart; run one process. No historical backfill, message-edit handling, or deletion synchronization. Gateway/SDK keeps operational guild/channel/member metadata in memory; this is not a promise of zero data processing. Bot responses remain in Discord until deleted.

HTTPS and exact-host checks reject credentials, all explicit ports, encoded host tricks, and unknown hosts. Known trackers are removed from generated links, including helper fallbacks. Platform canonicalization preserves content IDs, Facebook story/photo IDs, and Instagram image selection. Recognized short links for Amazon, TikTok, Instagram, Facebook, Reddit, and Twitter can expand through up to four HTTPS redirects within six seconds. Reddit compact /comments/ID destinations are recognized. If a Reddit share redirect is unavailable, a matching Discord native preview can supply its post ID from an exact share.redd.it preview URL. Conflicting preview IDs leave the share link unchanged. Crosspost video redirects can supply parent media while preserving the shared post’s attribution. Long card titles end at a word boundary with an ellipsis. Only known same-platform routes are followed; unresolved links stay unchanged. No cookies, login access, or JavaScript challenges are used.

## Provider availability: reference

Public helpers and media URLs can fail or expire. Initial metadata failure uses a strictly matched existing Discord preview where supported. On HTTP 5xx or recognized transport outages, the separately opted-in backup recipients in the website table are tried in order, then one ordinary bounded public metadata request to the exact source if necessary. Enable the fixed recipient list only after explicit approval with `BACKUP_PROVIDER_SHARING_APPROVED=yes`; it defaults to no. Each backup metadata request has a four-second timeout and 512 KiB bound, and there are at most two backup requests per post. The response must identify the same post, reject generic or restricted metadata, and use documented media routes; TikTok playback still requires an exact-video validated bounded attachment. HTTP 401, 403, 404, or 429, invalid/private/sensitive responses, and access challenges at any stage stop network failover. Threads and UpScrolled retain the conservative unavailable card if public or sensitive-content status cannot be verified. Facebook photo/post replacement may reuse an existing native image/text preview when Facebed is unavailable; native videos are not downgraded. See the [website supported-sites table](https://hayness666.github.io/link-embedder/help.html#supported-sites) for platform-specific fallbacks. There is no delayed backup timer removing working previews. No cookies, private-content access, login-gate bypasses, paid APIs, or guessed metadata are used. Unapproved media redirects are not followed.

## Sources

[Discord permissions](https://docs.discord.com/developers/topics/permissions), [Message Content intent](https://docs.discord.com/developers/events/gateway), [June 2026 intent review rules](https://support-dev.discord.com/hc/en-us/articles/40281523410967-Changes-to-Privileged-Intent-Access-for-Discord-Apps), [OGInstagram](https://github.com/seirenkr/OGInstagram), [fxTikTok](https://github.com/okdargy/fxTikTok), [FxEmbed](https://github.com/FxEmbed/FxEmbed), [vxReddit](https://github.com/dylanpdx/vxReddit), [Amazon ASIN](https://sell.amazon.com/blog/what-is-an-asin).

## Editing reposts

The original poster can open ⋯ → Edit Post, or Apps → Manage Post → Edit Post, change text or supported links, and save the same repost. Edit is hidden from other users and ownership is checked again on submission. Text-only edits preserve previews; changed links rebuild supported previews. Spoiler media and existing attachments are retained, and mentions are suppressed. Unavailable previews, incompatible native/custom format changes, or stale forms leave the existing post unchanged. Forms expire after ten minutes or a restart; reopen Manage Post. Older untracked reposts cannot be edited. No message bodies are persisted; the current repost supplies the form text.

## Pinterest attribution and Snapchat

Pinterest pin 155303888141933052 passed live large-image and visible tracking-cleanup verification. Linked handles are now derived only from a validated Pinterest author profile URL in matching metadata; unknown handles are omitted. This handle addition awaits deployment.

Snapchat Spotlight cards support public token routes, optionally prefixed by @username. Public Open Graph metadata must identify the same Spotlight and advertise an MP4 on the exact bolt-gcdn.sc-cdn.net host and /u/ path. Existing eight-second/512 KiB limits remain. The public red-panda Spotlight sample passed live custom-card QA with its author and description, Play/Download controls, and observed video playback. This verifies that sample, not every Spotlight or device. Profiles, private stories, and unrecognized short links remain unsupported.

## Preview sources at a glance

The original site is the source unless a third-party helper is named.

| Site | Source and rendering |
| --- | --- |
| Amazon | Public metadata |
| Bluesky | [fxbsky.app](https://github.com/FxEmbed/FxEmbed) |
| Facebook | [facebed.com](https://github.com/facebed/facebed) and public metadata |
| Instagram | [oginstagram.com](https://github.com/seirenkr/OGInstagram) |
| Pinterest | Public metadata |
| Reddit | [vxreddit.com](https://github.com/dylanpdx/vxReddit) |
| Snapchat | Public metadata |
| ✅ Threads | [fzthreads.com](https://github.com/AvianJay/fzthreads) |
| TikTok | [tnktok.com](https://github.com/okdargy/fxTikTok) |
| Twitter | [fxtwitter.com](https://github.com/FxEmbed/FxEmbed) |
| ✅ UpScrolled | Public metadata |

## Detailed route limits

Content availability varies; these limits do not indicate a different card layout. UpScrolled uses public structured post data with allowlisted images and video posters; in-card video playback is unavailable. Missing metadata can produce a linked unavailable notice.

- **Instagram Reels/posts:** Basic link card. `oginstagram` → oginstagram.com; preserves carousel selection
- **TikTok video/photo:** Custom cards via the approved `fxtiktok` helper (tnktok.com). When the helper supplies a supported public video within the 8 MiB attachment budget, the bot attaches it for playback in Discord. If it cannot attach the video in replacement mode, the source message is left intact. Public photo posts use the slideshow preview when available; private media is not fetched. TikTok mobile `m.tiktok.com/v/ID.html` destinations resolve to the same canonical video ID. Unresolved `tiktok.com/t/` shares show an unavailable card.
- **Twitter posts:** Basic link card. `fxembed` → fxtwitter.com
- **Bluesky posts:** Basic link card. `fxembed` → fxbsky.app
- **Reddit posts:** Basic link card. `vxreddit` → vxreddit.com; upstream can be fragile
- **Amazon:** Custom product card in replacement mode. Public metadata; availability varies
- **Facebook:** Approved Facebed photo, video, Reel, and post previews use verified public metadata. Optional public author lookups omit unavailable handles and preserve useful media.
- **UpScrolled public posts:** Shared text-first cards for canonical posts and validated same-post share redirects; video posters link through the normal title or source URL.
- **Snapchat:** Cards for public Spotlight and Stories. Representative Spotlight and individual Story video/photo samples passed live QA; 8 MiB attachment limit.
- **Pinterest:** Custom image card. Public metadata or exact Discord preview; no short links
- **Twitter Spaces / Lists:** Linked resource card. Matching Discord metadata when available; no audio player or private membership access
- **Threads public posts:** Custom card. `fzthreads` → fzthreads.com after approval; public text and allowlisted photos/video when supplied. Spoiler/private responses and failures use a linked fallback.

Spotlight videos are downloaded only from the validated Snapchat CDN, with no redirects, an eight-second timeout, MP4 signature validation, and an aggregate 8 MiB attachment limit. They are uploaded as named MP4 attachments; Attach Files permission is required. Failed downloads leave a text fallback, and failed reposts preserve the original. The tested public Spotlight sample passed live playback verification; this does not guarantee every post or device.

Public individual Story video and photo samples passed live Discord QA, alongside a fresh Spotlight sample. Saved Story collections have local test coverage but have not been verified live. Individual links select only their exact Snap; saved Stories show up to ten Snaps in one card, with a count and full-Story link when more exist. Validated Story HTML has a 2 MiB decompressed limit; Spotlight and other providers retain 512 KiB. Eight-second request timeouts and an aggregate 8 MiB attachment budget remain. Private, expired, mismatched, unsupported-overlay, or unavailable content does not yield a media gallery.

The author follows the title on the next line. One divider sits above the footer, after media, captions, and any quote or Story count.

Threads quotes use the verified display name and handle when available. Self-quotes reuse the name only for a matching identity; other authors may use one bounded fzthreads.com profile lookup. Missing or mismatched names retain a generic quoted-post label.

Recognized content links retain only functional parameters in the displayed URL and card target, such as Instagram carousel selection and Facebook content IDs. Unresolved short links are preserved until their destination is known. Signed media URLs are not modified.

URLs in post text, captions, and quotes are rendered as clickable links with visible destinations. Known tracking is removed where safe; signed URLs retain their parameters. A URL cut off by the 300-character caption or quote limit stays unlinked.

Threads support does not cover every mobile sharing format or guarantee previews for plain reposts.

UpScrolled cards show the display name, handle, full text, icon, and shared layout. Video opens through the normal linked title or source URL; the card has no in-card video player or extra video CTA. Real quote-post metadata and additional media formats remain unverified.

Threads omits the helper-generated leading reply annotation, matching Twitter and Bluesky. Ordinary post text and genuine quotes remain unchanged.

Facebook handle enrichment is optional and bounded to 1.5 seconds. It requires matching public content and owner metadata; access challenges are not followed. Successful lookups cache in memory for five minutes, failures for 30 seconds, with a maximum of 128 entries. Lookup failure preserves the useful Facebed card. The host video sample resolved a handle; the photo sample remained blocked. Text-only cards and revised post ordering have local test coverage; final deployment verification is pending.

Server administrators can use `/permissions` to check the bot’s effective permissions in the current channel or choose another channel they can manage. Results are private; the command never changes roles or channel permissions.
