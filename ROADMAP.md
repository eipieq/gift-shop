# APOLLO: roadmap

A small gift shop for books, records and films. Pick something for a friend off a hand-picked shelf,
have it wrapped at the counter the way you want, and send a link. They pull the ribbon to untie it and
tear the paper off to find it.

Target: Netlify Unwrapped, Track 1 (Gifting). Deadline Dec 7, 2026, 11:59pm PT.
Required primitive: Netlify Server or Netlify Agent Runners, powering a core feature.

Each phase ends with a commit.

## Phase 1: Visual direction
- [x] 1.1 Direction board with three options (`design/directions.html`)
- [x] 1.2 Pick a direction (and name): APOLLO, neon sign, light background, Arial body
  - [x] Marker handwriting (Caveat) for what a shopkeeper would write: shelf labels, shelf-talkers, tags, hints
  - [x] Wooden shelf ledges; books, records and films drawn as objects (spine, sleeve and vinyl, case)
- [ ] 1.3 Design tokens in their own file (they live at the top of `src/styles.css` for now)

## Phase 2: Scaffold and first deploy
- [x] 2.1 Netlify Server (Hono, `netlify/server/`), gifts in Netlify Blobs
- [x] 2.2 Vite + React front end, Hono server routes
- [x] 2.3 Deployed to production (spine-and-groove.netlify.app)
- [x] 2.4 Production is public so recipients and judges can open links; deploy previews stay behind
      team login (`sso_login_context: non_production`, Anil's call, Dec 7)
- Local check of the production build: `netlify serve` needs Node 24 (Netlify Server); locally it sends
  every non-static path to the server, so page routes there go through the `/?go=` fallback

## Phase 3: The shop
- [x] 3.1 What we shelve: a curated catalogue, not a chart (`catalogue/shelves.ts`, 99 titles).
      Each aisle has four shelves: the season, new this year (2026 prizes and critics' lists),
      never miss, and one for a particular person (small people, winter evenings, family night).
      Every title has a shelf-talker note saying who it's for.
- [x] 3.2 `npm run shelve` resolves covers, cover proportions and links from Apple's catalogue
      (films through the iTunes charts and Wikidata, since film search is gone)
- [x] 3.3 Shop front (window of wrapped gifts, aisle doors, the Christmas table), aisles, item pages
- [x] 3.4 Stockroom: ask the clerk for anything not on the shelves (server search, cached)
- [x] 3.5 Real URLs: `/books`, `/records`, `/films`, `/item/:id`, `/wrap/:id`, `/g/:id`

## Phase 4: The wrapping counter
Reference for the feel: bubbbly.com/book-gift (pull the ribbon, tear the paper, stickers you can move).

- [x] 4.1 Canvas renderer (`src/wrap/`): lit paper with crinkles, creases and a bevel; object underneath per medium
- [x] 4.2 Papers drawn in code (12), including APOLLO house paper, tartan, sheet music and gold foil
- [x] 4.3 Ribbons (10: satin, velvet, gingham, baker's twine, jute), tied cross, band or none, with a puffed bow
- [x] 4.4 Stickers (12): tap to add, drag to move, tap to turn, drag off to peel
- [x] 4.5 Tag hangs from the ribbon (to, from, in handwriting); a note found inside
- [x] 4.6 Try opening it before sending

## Phase 5: The clerk
- [ ] 5.1 "Describe your friend" prompt
- [ ] 5.2 Clerk picks one item per aisle with a shelf-talker note (primitive-powered)
- [ ] 5.3 Fallback when the clerk is unavailable

## Phase 6: Sending and unwrapping
- [x] 6.1 Save the whole design on the server (validated against what we stock), short link, mark opened
- [x] 6.2 Pull the ribbon to untie the bow; it slides off with the tag. Tear the paper in strips that
      peel back and fly away; the record slides out of its sleeve. "Untie it for me" and "tear it for me".
- [x] 6.3 Reveal card: cover, title, creator, the note, where to get it, wrap one back
- [x] 6.4 Paper and ribbon sounds (Web Audio), with a sound toggle
- [ ] 6.5 Send a thank-you back (stretch)

## Phase 7: Polish and submit
- [x] 7.1 Mobile layout, loading and empty states
- [x] 7.2 Open Graph image (`public/og.jpg`, made from the renderer on `/lab?og`)
- [ ] 7.3 Final production deploy, then submit at netlify.com/unwrapped/submit
