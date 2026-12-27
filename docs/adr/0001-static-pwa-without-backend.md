# Static PWA without a backend, one Trakt app per owner

Traktoulette is a static PWA that calls the Trakt API straight from the browser. Each owner registers their own Trakt app and enters its client ID in Traktoulette on first launch. We rejected a Docker container with a small backend: static files can be hosted anywhere for free, and Trakt's PKCE flow needs no client secret, so there is nothing for a server to protect.

## Consequences

- The client ID and the Trakt token live only in the owner's browser. The published files contain nothing personal, so an instance needs no access protection.
- The build is identical for everyone; a fork needs no build variables.
- The client ID is entered once per device, and on iPhone once more after installing to the home screen, because the installed app does not share storage with Safari.
- Trakt deletes apps after 30 days without use, so an idle instance may need a new client ID.
