# Tanvir Ahmed — Space Portfolio

A space-themed personal portfolio with a black hole ray-traced live (gravitational lensing,
Doppler-beamed accretion disk) and procedurally generated planets: Earth, Moon, Mars,
Jupiter, Saturn and Neptune. Plain HTML/CSS/JS with no build step and no dependencies.

![Home page preview](images/preview-home.jpg)

## Run locally
Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8000   # then visit http://localhost:8000

## Files
- `index.html` — all content (edit text here)
- `css/style.css` — styling
- `js/blackhole.js` — WebGL black hole shader
- `js/planets.js` — WebGL procedural planets
- `js/main.js` — loader, typing effect, terminal, contact form, animations
- `js/blog.js` — Lunar Logbook (blog, articles, Moon Gallery)
- `js/posts.js` — blog posts that ship with the site

## Things to personalise (search for `EDIT:` in index.html)
- **Projects** (Mission Archive): the six projects are samples. Replace them with your real work and links.
- **Skills**: adjust them to match exactly what you know (also update the orbit labels).
- **Research interests** and **Flight Path**: add your university, years and achievements.
- **Social links**: GitHub, LinkedIn and Google Scholar point to `#` for now.
- Typing roles: the `roles` array in `js/main.js`.
- Terminal answers: the `commands` object in `js/main.js`.

## Lunar Logbook (blog)
- **On the published claude.ai page:** sign in as the owner and press **+ New log**. You can add a title, type
  (Blog, Article or Photo story), date, up to 8 photos and your text. Open a log to **Edit** or **Delete** it.
  Only you can add or change logs; signed-in visitors with the link can read them.
- **On any other host (GitHub Pages, Netlify...):** put photos in `images/blog/` and add an entry to
  `js/posts.js` (instructions at the top of that file). Logs written on the claude.ai page are stored
  there and do not move to other hosts.

## Deploy for free
Push this folder to a GitHub repository named `<username>.github.io` (or enable GitHub Pages),
or drag and drop the folder onto Netlify or Vercel.
