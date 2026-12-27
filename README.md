# Traktoulette

Can't choose a movie for tonight? Traktoulette picks a random one from your [Trakt](https://trakt.tv) watchlist.

![Start with filters, a picked movie, and the rating panel](docs/screens.png)

- Narrow the watchlist by genre, year, length and rating, then spin.
- See the poster, ratings, plot and trailer of the picked movie.
- Rate it or mark it as watched, and Trakt gets the change. Without a connection the change waits on the phone.
- Install it to the home screen. It opens offline and still shows your last pick.

You run your own copy. It is a set of static files with no server behind them: your client ID and Trakt access stay in your browser.

## Set up your copy

You need a [Cloudflare](https://dash.cloudflare.com/sign-up) account, a [GitHub](https://github.com/signup) account and a Trakt account.

### 1. Publish it

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/zonterone/traktoulette)

The button copies this repository to your GitHub account, builds it and publishes it.

1. The first time, press **New GitHub connection** and then **Install & Authorize**. Cloudflare then shows a list of your repositories: do not pick one, come back here and press the button again.
2. In **Git account** pick your GitHub account. Leave the other settings as they are and press **Deploy**.
3. When the build is done, open the project's page in Cloudflare and press **Visit**. The address looks like `https://traktoulette.<your-name>.workers.dev`.

Every push to the main branch of your copy publishes it again.

If Cloudflare says "You must reinstall the Cloudflare GitHub App", [uninstall the app on GitHub](https://github.com/settings/installations) and start from the first step. Sites that are already published stay online.

### 2. Create a Trakt app

1. Open the address of your copy, starting with `https://`. It shows the **Your Trakt app** screen.
2. Follow **Create an app on Trakt**. Trakt asks you to link a verified GitHub account first.
3. Press **Create app** and give the app any name. Leave the type at Development.
4. Copy the **Redirect URI** and the **Allowed origin** from Traktoulette into **Redirect URIs** and **Allowed origins**. Fill in both, although Trakt marks the second one as optional. They must match exactly.

No client secret is needed.

### 3. Connect

1. Copy the client ID of your Trakt app, paste it into Traktoulette and press **Save**.
2. Press **Connect** and allow access on Trakt.

### 4. Install it on your phone

- **iPhone:** in Safari open **Share**, then **Add to Home Screen**. Open Traktoulette from its icon, then enter the client ID and connect once more: the installed app does not share data with Safari.
- **Android:** in Chrome open the menu, then **Add to Home screen**.

Installing matters on iPhone. Safari [deletes a site's data](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) after 7 days of use without a visit to that site, and you would have to set it up again. The installed app keeps its data.

## If Trakt stops accepting the client ID

Trakt [deletes apps](https://developer.trakt.tv/docs/api-use-policy) that nobody has used for 30 days in a row. An app that was only tested in its first 30 days is deleted too. Your Trakt account and history are not affected.

Create a new Trakt app as in step 2. Then open Settings in Traktoulette, tap **Client ID**, paste the new one, save and connect again. Do this on every device.

## Development

Needs Node.js 22.22.2 or later in 22, 24.15 or later in 24, or 26 and later.

```sh
npm ci
npm run dev
```

The app opens on `http://localhost:5173`. To sign in there, add `http://localhost:5173/callback` as a redirect URI and `http://localhost:5173` as an allowed origin to your Trakt app.

```sh
npm test           # tests, with a fake Trakt
npm run lint
npm run typecheck
npm run build      # production files in dist/
npm run preview    # serves dist/, with the service worker
```

[GLOSSARY.md](GLOSSARY.md) explains the words used in the code. [docs/adr](docs/adr) records the decisions, and [docs/design](docs/design) holds the design.

## License

[MIT](LICENSE). Traktoulette uses Trakt but is not endorsed or certified by Trakt.
