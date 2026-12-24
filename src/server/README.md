Run `npm run build` then `npm start`. The same server handles static files and
WebSockets at `/rooms`. HOST defaults to 127.0.0.1, PORT to 8787, MAX_ROOMS
to 32. The Vite development server proxies /rooms to the default game server.
Room state is in memory. Rejoining from the same browser restores reserved
seats with a private token. A room with no browsers expires after five minutes.
