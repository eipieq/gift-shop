# APOLLO: roadmap

A small digital gift shop for trending books, music and films. Pick something for a friend, have it wrapped
at the counter the way you want, and send a link they can unwrap.

Target: Netlify Unwrapped, Track 1 (Gifting). Deadline Dec 7, 2026, 11:59pm PT.
Required primitive: Netlify Server or Netlify Agent Runners, powering a core feature.

Each phase ends with a commit.

## Phase 1: Visual direction
- [x] 1.1 Direction board with three options (`design/directions.html`)
  - [x] Storefront sign and awning per direction
  - [x] Wrapped book, record and film shapes per direction
  - [x] Palette, type pairing and gift tag per direction
- [ ] 1.2 Pick a direction (and name)
  - [x] Cosmos-led direction "Night window, daylight counter" (replaced)
  - [x] Beige paper direction with real Pixabay decor and wrapping papers (`design/direction.html`)
  - [x] Name: APOLLO, with a neon sign
  - [x] Current look: light background, no texture, Arial body, neon sign (Tilt Neon)
  - [ ] Further design passes, guided by Anil
- [ ] 1.3 Turn it into design tokens (`design/tokens.css`): colours, type, paper patterns, ribbons

## Phase 2: Scaffold and first deploy
- [x] 2.1 Read the docs and choose the primitive: Netlify Server (Hono, `netlify/server/`), gifts in Netlify Blobs
- [x] 2.2 Scaffold the app (Vite + React front end, Hono server routes)
- [x] 2.3 Link a Netlify site and deploy to production (spine-and-groove.netlify.app)
- [ ] 2.4 Turn off Netlify visitor login protection so judges can open it

## Phase 3: The shop
- [x] 3.1 Storefront with three aisles: Books, Music, Films
- [x] 3.2 Trending catalogue through the server (cached in memory on the long-lived server).
      Gifts carry the cover and details only, not access to the work.
  - [x] Books: Open Library trending this week, plus search
  - [x] Music: Apple Music most-played albums, plus iTunes album search
  - [x] Films: iTunes top movies chart (search filters the top 100)
- [x] 3.3 Pick an item and take it to the counter

## Phase 4: The wrapping counter
- [x] 4.1 Wrap shape per medium: slab (book), flat square (record), wide box (film)
- [x] 4.2 Paper patterns (16) — photo paper still to do
- [x] 4.3 Bow styles (4) with matching ribbon
- [ ] 4.4 Seal / stamp placed on the gift (drag, rotate)
- [x] 4.5 Gift tag: to, from, note

## Phase 5: The clerk
- [ ] 5.1 "Describe your friend" prompt
- [ ] 5.2 Clerk picks one item per aisle with a shelf-talker note (primitive-powered)
- [ ] 5.3 Fallback when the clerk is unavailable

## Phase 6: Sending and unwrapping
- [x] 6.1 Save the gift on the server, return a short link (`/g/<id>`), mark opened
- [ ] 6.2 Unwrap scene per medium (basic version done: bow lifts, paper splits, same for all)
- [x] 6.3 Reveal card: cover, title, creator, genre, year, note
- [ ] 6.4 Send a thank-you back (stretch)

## Phase 7: Polish and submit
- [ ] 7.1 Mobile layout, loading and empty states, sound (optional)
- [ ] 7.2 Open Graph image for gift links
- [ ] 7.3 Final production deploy, then submit at netlify.com/unwrapped/submit
