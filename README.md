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
- `admin.html`, `js/admin.js`, `css/admin.css` — admin panel (Mission Control) for writing logs and uploading photos
- `js/config.js` — your Supabase Project URL and anon key (used by the blog and the admin panel)
- `supabase/setup.sql` — creates the posts table, photo bucket and security rules
- `js/vendor/supabase-2.119.0.js` — supabase-js library (MIT licence)

## Things to personalise (search for `EDIT:` in index.html)
- **Projects** (Mission Archive): the six projects are samples. Replace them with your real work and links.
- **Skills**: adjust them to match exactly what you know (also update the orbit labels).
- **Research interests** and **Flight Path**: add your university, years and achievements.
- **Social links**: GitHub, LinkedIn and Google Scholar point to `#` for now.
- Typing roles: the `roles` array in `js/main.js`.
- Terminal answers: the `commands` object in `js/main.js`.

## Lunar Logbook (blog)
There are three ways to add logs:

1. **Admin panel (recommended for GitHub Pages):** open `/admin.html` on your site (there is also a small
   "Mission control" link in the footer), sign in, then write a log and upload up to 8 photos. It appears on the
   blog straight away. You can edit and delete logs from the same page. This needs the one-time Supabase
   setup below.
2. **On the published claude.ai page:** sign in as the owner and press **+ New log**. Those logs stay on claude.ai.
3. **By hand:** put photos in `images/blog/` and add an entry to `js/posts.js`.

### Admin panel setup (once, about 10 minutes, free)
The login is checked by [Supabase](https://supabase.com) on its servers, so no password is stored in this
website's code. Database rules only let your admin email write; everyone else can only read.

1. Create a free account and a new project at supabase.com.
2. In the project, open **SQL Editor → New query**, paste all of `supabase/setup.sql` and press **Run**.
   (It uses `tanvir.ahmed.swe@gmail.com` as the admin email. If you change it, edit every policy in that file.)
3. Open **Authentication → Users → Add user → Create new user**. Enter your admin email and a strong password,
   and tick **Auto Confirm User**.
4. Open **Authentication → Sign In / Providers** and turn **off** "Allow new users to sign up".
5. Open **Authentication → URL Configuration** and set **Site URL** to your website address
   (for the "Forgot password?" email to come back to `admin.html`).
6. Open **Project Settings → API**, copy the **Project URL** and the **anon public** key into `js/config.js`,
   then commit and push. The anon key is meant to be public. **Never** put the `service_role` key or a password
   in any file of this site.

## Deploy for free
Push this folder to a GitHub repository named `<username>.github.io` (or enable GitHub Pages),
or drag and drop the folder onto Netlify or Vercel.
