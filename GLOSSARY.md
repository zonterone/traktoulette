# Traktoulette

Picks a random movie from the owner's Trakt watchlist. Anyone can run their own copy.

## Language

**Instance**:
One person's own running copy of Traktoulette, connected to their own Trakt account.
_Avoid_: Deployment, installation

**Owner**:
The person an instance runs for; their watchlist is the one being picked from.
_Avoid_: User, client, account

**Watchlist**:
The owner's Trakt watchlist: what they plan to watch. Personal, liked and public Trakt lists are different things and are not watchlists.
_Avoid_: List, queue, backlog

**Movie**:
A released film from the watchlist, the only thing Traktoulette picks. Shows, seasons and episodes in the watchlist are ignored.
_Avoid_: Title, item, media, film

**Pool**:
The movies a spin can pick from: the watchlist narrowed by the current filters.
_Avoid_: Results, candidates, filtered list

**Spin**:
One random pick from the pool; always yields exactly one movie.
_Avoid_: Roll, shuffle, draw
