# Volt Ridge • Apex

[Play Volt Ridge on Vercel](https://volt-ridge-orpin.vercel.app/)

Start a Time Trial or create a room and copy its invitation link for up to nine friends. Use the garage to choose a car.

Use Node 24 and run `npm run dev`. Open http://127.0.0.1:3000. The local server uses an in-memory SQLite database. Restarting clears local rooms. The bundled engine is included.

Choose Graphics → Ultra and Dynamic for maximum detail. Performance mode reduces geometry and resolution. The software renderer supports machines without WebGL but omits GPU effects. The ten fictional designs take inspiration from the named marques. Tree foliage uses overlapping textured surfaces.

## Development

To edit the Three.js renderer, install dependencies with `npm install --no-save three@0.180.0 esbuild@0.28.2`. Rebuild with `npx esbuild world.js --bundle --minify --outfile=engine.js`. Restart the local server after changes.

Run `TEST=1 node qa.mjs` and `TEST=1 node test.js` in a POSIX shell. These simulate inputs and race updates, including ten drivers. They do not benchmark GPU performance or test Internet latency.

## Hosting

Run `node stage.js` to regenerate the vercel folder. This static site forwards /sync to the existing Cloudflare Worker and shares its rooms. Production is intended for signed-out players. Search indexing is disabled. Before enabling search indexing, choose the canonical host, align metadata and sitemap with it, and remove the preview indexing restrictions for production only.

The local server and build.js use server.js and the drizzle schema for the Cloudflare variant. The original site metadata references the Cloudflare host. No credentials are included.
