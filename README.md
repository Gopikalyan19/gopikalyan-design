# gopikalyan-design

Portfolio of Gopi Kalyan, UI/UX designer. A static site: plain HTML pages, precompiled Tailwind and a little vanilla JS. No framework and no build step is needed to run it. Open any `.html` file or serve the folder.

## Structure

```
/                          pages (they stay at the top level so their URLs never change)
├── index.html             home
├── about.html
├── works.html
├── case-studies.html      case study index
├── case-innerwhispers.html
├── case-rift.html
├── case-techm.html
├── logo-design.html
├── privacy.html · terms.html
├── 404.html
│
└── assets/
    ├── css/
    │   ├── site.css           shared on every page: type, reveals, cursor, nav, loader
    │   ├── tailwind.css       compiled Tailwind (generated, do not edit)
    │   ├── tailwind.src.css   Tailwind input
    │   ├── components/        styles for one reusable block
    │   │   └── booking.css        "Book a call" calendar (home)
    │   └── pages/             styles used by one page only
    │       ├── home.css · about.css · 404.css · case-studies.css
    │       ├── case-innerwhispers.css · logo-design.css
    │       └── legal.css          privacy + terms
    ├── js/
    │   ├── site.js            shared on every page: loader, smooth scroll, reveals, cursor
    │   ├── components/
    │   │   └── booking.js         "Book a call" calendar logic (home)
    │   └── pages/             scripts used by one page only
    │       ├── home.js · about.js · logo-design.js · 404.js
    │       └── legal.js           privacy + terms
    ├── images/
    │   ├── icons/             favicon, apple-touch-icon
    │   ├── me/                portraits of Gopi
    │   ├── work/              project screenshots (desktop + -mobile pairs)
    │   ├── case/              case study screenshots, one folder per project
    │   │   ├── innerwhispers/ · rift/ · techm/
    │   ├── logos/             logos shown on the Logo Design page
    │   └── shiro/             Shiro photo board (shiro-01 … numbered as on the About page)
    └── video/                 videos (home page video card)
```

## Load order on a page

```
site.css → components/*.css or pages/logo-design.css → tailwind.css → pages/<page>.css
site.js  → components/*.js → pages/<page>.js
```

- Page scripts run after `site.js`, so they can use its helpers: `$`, `$$` and `reduce` (prefers-reduced-motion).
- The one script kept inline is in `404.html`. It sets `<base href>` and has to run before anything else loads.

## Common edits

- **Add a Shiro photo:** put the image in `assets/images/shiro/` as the next number (`shiro-08.jpg` …). Then copy a `<figure class="sh-ph">` line inside `#shScatter` in `about.html` and set `src`, `width`, `height` and `alt`. It takes the next free spot on the board and numbers itself.
- **Change styles:** edit `site.css` for anything shared, or the page's file in `assets/css/pages/`. Afterwards, bump the `?v=` on that file's `<link>` so browsers fetch the new version.
- **New Tailwind classes:** classes that aren't compiled yet only work after a rebuild. Run `npm install` once, then `npm run build`.
