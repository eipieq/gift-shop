# Gift shop: roadmap

A small digital shop for books, records and films. Pick something for a friend, have it wrapped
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
  - [ ] Approve direction and name
- [ ] 1.3 Turn it into design tokens (`design/tokens.css`): colours, type, paper patterns, ribbons

## Phase 2: Scaffold and first deploy
- [ ] 2.1 Read the Netlify Server / Agent Runners docs and choose the primitive
- [ ] 2.2 Scaffold the app (front end + server routes)
- [ ] 2.3 Link a Netlify site and deploy a hello-world to production early

## Phase 3: The shop
- [ ] 3.1 Storefront with three aisles: Books, Records, Films
- [ ] 3.2 Catalogue search through the server
  - [ ] Books: Open Library
  - [ ] Records: MusicBrainz / iTunes Search
  - [ ] Films: Internet Archive (public domain shelf)
- [ ] 3.3 Item detail and "take to the counter"

## Phase 4: The wrapping counter
- [ ] 4.1 Wrap shape per medium: slab (book), flat square (record), cassette (film)
- [ ] 4.2 Paper patterns and photo paper
- [ ] 4.3 Ribbon and bow styles
- [ ] 4.4 Seal / stamp placed on the gift (drag, rotate)
- [ ] 4.5 Gift tag: to, from, note

## Phase 5: The clerk
- [ ] 5.1 "Describe your friend" prompt
- [ ] 5.2 Clerk picks one item per aisle with a shelf-talker note (primitive-powered)
- [ ] 5.3 Fallback when the clerk is unavailable

## Phase 6: Sending and unwrapping
- [ ] 6.1 Save the gift on the server, return a short link
- [ ] 6.2 Unwrap scene per medium: unfold paper (book), slide out sleeve (record), lift lid + ticket stub (film)
- [ ] 6.3 Reveal card with where to read / listen / watch
- [ ] 6.4 Send a thank-you back (stretch)

## Phase 7: Polish and submit
- [ ] 7.1 Mobile layout, loading and empty states, sound (optional)
- [ ] 7.2 Open Graph image for gift links
- [ ] 7.3 Final production deploy, then submit at netlify.com/unwrapped/submit
