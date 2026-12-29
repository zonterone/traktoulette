# Design

Snapshot of the Traktoulette canvas made in Claude Design, taken on 2026-12-27. It fixes the look, the texts and the behavior of every screen. The filter phrase and options in `CutsStart.dc.html` and `UIBehavior.dc.html` were changed here on 2026-12-28, not on the canvas. So were the heights of Spin, the scores and the answers to “When watched?”: with Rate, Watched and Spin again they now share one block of 118 px. The version in `CutsSettings.dc.html` was added here on 2026-12-29.

The `.dc.html` files are mockups to read, not code to import: they need the canvas runtime (`support.js`), which is not here. Take values, texts and states from them and write the app's own components.

## Where to look

| What | File |
| --- | --- |
| Behavior rules for all screens. Read first | `UIBehavior.dc.html` |
| Colors, fonts and text sizes | `theme.css`, `UIColor.dc.html`, `UIType.dc.html` |
| Component states | `UIControls.dc.html` |
| Start: ready, choosing genres, no matches, loading, no connection, not connected, refused, empty watchlist | `CutsStart*.dc.html` |
| Movie card: ready, spinning, poster loading, missing data, rating, when watched, undo, sent, sending failed | `CutsCard*.dc.html` |
| Setup: empty, filled, invalid, changing the client ID | `CutsSetup.dc.html`, `Setup*.dc.html` |
| Settings | `CutsSettings.dc.html` |
| App icon | `AppIcon.dc.html` |

A state file such as `CutsCardUndo.dc.html` only names the state; its markup is in `CutsCard.dc.html` or `CutsStart.dc.html`. Movies, usernames and IDs in the mockups are made up.

## Where the design overrides the spec

The spec is issue #1. Where the two differ, the design wins:

- A choice made less than 5 seconds before the app is closed is sent at the next launch. The spec accepted losing it.
- The movies shown in the current round are remembered after a reload. The spec forgot them.
- A new round does not open with the movie just shown, unless it is the only match.
- After a failed send the app retries by itself while it is open and online. "Try again" is there too.
- The score of a watched movie can be changed, without asking for the date again.
- An empty watchlist has its own state on Start.
- Settings show the name of the connected Trakt account.

## Where the app differs from the mockups

- The upper year is the current year. The mockups have 2026 typed in.
- Fonts are bundled with the app. The mockups load them from Google Fonts, which would fail offline.
- Signing out while some choices have not reached Trakt asks for confirmation first. The mockups warn only when the client ID changes.
- When Trakt access has ended and some choices have not reached Trakt, changing the client ID warns only that they will be lost. The mockup has a warning only for a signed-in owner.
- On an empty watchlist Start still shows the last pick, so that a movie just watched can be rated. The mockup hides it.
- In the installed app the top space is only the device safe area, with no 47 px minimum.
- In the installed app the status bar is transparent, and the poster goes under it with a shade on top that keeps the clock readable. The mockups give the status bar the ground color. iOS reads this once, when the app is added to the home screen.
- Panels slide up from the bottom in 250 ms, and everything but the word being changed dims and blurs. They close at once, and a change of content inside an open panel does not slide. With reduced motion they open at once too. The mockups have no motion here.
- A spin cuts through 19 titles in about 3.1 seconds. The mockups have 9 titles in 2.3 seconds.
