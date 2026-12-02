/* =====================================================================
   Lunar Logbook — posts that ship with the site.

   These show everywhere the site is hosted (GitHub Pages, Netlify, ...).
   On the published claude.ai page you can also add posts and photos
   straight from the page with the "+ New log" button (owner only).

   To add a post here:
     1. Put photos in the folder  images/blog/
     2. Copy the block below, change the fields, keep the commas.
   category: "Blog", "Article" or "Photo story"
   date:     "YYYY-MM-DD"  (the Moon phase on the card is computed from it)
   photos:   ["images/blog/my-photo.jpg", ...]   (first one is the cover)
   body:     plain text; leave an empty line between paragraphs.
   ===================================================================== */
window.STATIC_POSTS = [
  {
    id: 'welcome',
    title: 'Hello from the Lunar Logbook',
    category: 'Blog',
    date: '2026-12-02',
    photos: [],
    body: `Welcome to my Lunar Logbook — a quiet corner of this site, far from the pull of the event horizon.

Here I will share personal notes, articles about cyber security and machine learning, the stories behind my research papers, and photos from conferences, campus life and everyday moments.

Like the Moon, this logbook will go through phases: some entries long and technical, some short and personal. Thanks for stopping by.`,
  },
];
