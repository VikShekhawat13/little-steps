# Tools

Helpers that are not part of the app. Each folder has its own `npm install`.

## database-tests
Runs the scripts in `supabase/migrations` in a small Postgres on your computer and checks who may do what. It never touches the real server.

    cd tools/database-tests && npm install && npm test

## store-art
Makes the app icon, the store banner and the screenshots. Needs Chrome.

1. `cd tools/store-art && npm install && node icon.mjs` draws the icons ("Curled up") into `out/`. Copy the ones you want into `assets/` and `store/`; `node banner.mjs` makes the store banner.
2. For screenshots, copy `seed-page.tsx.txt` to `src/app/seed.tsx` and start the web version on port 8081. This page fills the app with made-up data.
3. `node shots.mjs` takes the pictures into `raw/`.
4. `node compose.mjs` **replaces** the banner and everything in `store/screenshots`.
5. Delete `src/app/seed.tsx` again. It must never be in a build.
