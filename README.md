<div align="center">

<br>

<img src=".github/readme/index.jpg" alt="Home page of the portfolio: Gopi Kalyan, UI/UX designer" width="100%">

<br><br>

# Gopi Kalyan

**Less noise. More clarity.**

UI/UX designer. I turn messy ideas into products people get at a glance.

<br>

`PORTFOLIO` &nbsp;·&nbsp; `STATIC HTML` &nbsp;·&nbsp; `TAILWIND` &nbsp;·&nbsp; `VANILLA JS` &nbsp;·&nbsp; `NO BUILD STEP`

<br>

[About](about.html) &nbsp;&nbsp;/&nbsp;&nbsp; [Works](works.html) &nbsp;&nbsp;/&nbsp;&nbsp; [Case studies](case-studies.html) &nbsp;&nbsp;/&nbsp;&nbsp; [Logo design](logo-design.html) &nbsp;&nbsp;/&nbsp;&nbsp; [gopibussey@gmail.com](mailto:gopibussey@gmail.com)

<br>

</div>

---

<br>

## (01) — Overview

A hand-built portfolio with nine projects, three long-form case studies and a logo design page. The pages are written in plain HTML. Styling comes from precompiled Tailwind plus a small shared stylesheet. Motion and interaction are vanilla JavaScript, with no framework and no dependencies at runtime.

Open any `.html` file in a browser, or serve the folder from any static host.

<br>

<table>
  <tr>
    <td width="50%"><img src=".github/readme/works.jpg" alt="Works page: Selected work, with an index of nine projects"></td>
    <td width="50%"><img src=".github/readme/logo-design.jpg" alt="Logo Design page: a pencil sketch of the InnerWhispers mark on a construction grid"></td>
  </tr>
  <tr>
    <td align="center"><sub><code>WORKS</code> &nbsp; Nine projects, one index</sub></td>
    <td align="center"><sub><code>LOGO DESIGN</code> &nbsp; Marks built on a grid</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src=".github/readme/about.jpg" alt="About page: Less noise. More clarity."></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><code>ABOUT</code> &nbsp; Experience, tools, GitHub activity and a photo board of Shiro</sub></td>
  </tr>
</table>

<br>

## (02) — Pages

| Page | File | What's on it |
| :--- | :--- | :--- |
| Home | `index.html` | Hero, selected work, book-a-call calendar |
| About | `about.html` | Story, Shiro photo board, experience, tools map, GitHub activity, playlist |
| Works | `works.html` | All nine projects with desktop and phone shots |
| Case studies | `case-studies.html` | Index of the three long reads |
| InnerWhispers | `case-innerwhispers.html` | Counselling and therapy platform |
| Rift | `case-rift.html` | Browser-based code editor |
| TechM Internship Portal | `case-techm.html` | Early-careers portal for Tech Mahindra |
| Logo design | `logo-design.html` | Sketch-to-ink hero, marks board, squint test, process, quick brief |
| Legal | `privacy.html` · `terms.html` | Privacy policy and terms |
| Not found | `404.html` | Works at any address, links back home |

<br>

## (03) — Structure

```text
.
├── *.html                      pages, kept at the top level so their URLs never change
│
├── assets/
│   ├── css/
│   │   ├── site.css            shared: type, reveals, cursor, nav, loader
│   │   ├── tailwind.css        compiled Tailwind (generated, do not edit)
│   │   ├── tailwind.src.css    Tailwind input
│   │   ├── components/
│   │   │   └── booking.css     book-a-call calendar
│   │   └── pages/              one file per page: home, about, logo-design,
│   │                           case-studies, case-innerwhispers, legal, 404
│   │
│   ├── js/
│   │   ├── site.js             shared: loader, smooth scroll, reveals, cursor
│   │   ├── components/
│   │   │   └── booking.js      book-a-call calendar logic
│   │   └── pages/              home, about, logo-design, legal, 404
│   │
│   ├── images/
│   │   ├── icons/              favicon, apple-touch-icon
│   │   ├── me/                 portraits
│   │   ├── work/               project shots, desktop + "-mobile" pairs
│   │   ├── case/               case study shots: innerwhispers/ rift/ techm/
│   │   ├── logos/              marks shown on the logo design page
│   │   └── shiro/              shiro-01 … numbered as on the About page
│   │
│   └── video/                  home page video card
│
└── .github/readme/             screenshots used in this file
```

<br>

## (04) — How it loads

Every page pulls in the shared files first, then only what it needs.

```text
CSS    site.css  →  components/ or pages/logo-design.css  →  tailwind.css  →  pages/<page>.css
JS     site.js   →  components/                            →  pages/<page>.js
```

- **Helpers.** Page scripts run after `site.js`, so they can use its helpers: `$`, `$$` and `reduce`, which is true when the visitor prefers reduced motion.
- **Inline script.** The only inline script is in `404.html`. It sets `<base href>` before anything else loads, so the page works at any missing address.
- **Cache busting.** Files are linked with a `?v=` query. After an edit, bump it so returning visitors get the new version.

<br>

## (05) — Making changes

<table>
  <tr>
    <td width="32%" valign="top"><code>ADD A SHIRO PHOTO</code></td>
    <td>
      Save the image in <code>assets/images/shiro/</code> as the next number, for example <code>shiro-08.jpg</code>.
      In <code>about.html</code>, copy one <code>&lt;figure class="sh-ph"&gt;</code> line inside <code>#shScatter</code>.
      Set its <code>src</code>, <code>width</code>, <code>height</code> and <code>alt</code>.
      It takes the next free spot on the board and numbers itself.
    </td>
  </tr>
  <tr>
    <td valign="top"><code>CHANGE A STYLE</code></td>
    <td>
      Edit <code>site.css</code> for anything shared, or the page's own file in <code>assets/css/pages/</code>.
      Then bump the <code>?v=</code> on that file's <code>&lt;link&gt;</code>.
    </td>
  </tr>
  <tr>
    <td valign="top"><code>USE NEW TAILWIND CLASSES</code></td>
    <td>
      Only classes already in <code>tailwind.css</code> work out of the box.
      For new ones, run <code>npm install</code> once, then <code>npm run build</code>.
      Use <code>npm run watch</code> while editing.
    </td>
  </tr>
  <tr>
    <td valign="top"><code>ADD A PROJECT IMAGE</code></td>
    <td>
      Put desktop and phone shots in <code>assets/images/work/</code> as <code>name.webp</code> and <code>name-mobile.webp</code>.
      Case study shots go in <code>assets/images/case/&lt;project&gt;/</code>.
    </td>
  </tr>
</table>

<br>

## (06) — Typefaces

| Role | Typeface | Source |
| :--- | :--- | :--- |
| Display | Cabinet Grotesk | Fontshare |
| Text | Satoshi | Fontshare |
| Labels | JetBrains Mono | Google Fonts |
| Name in the nav | Instrument Serif | Google Fonts |

<br>

---

<div align="center">

<br>

<sub>DESIGNED &amp; BUILT BY HAND &nbsp;·&nbsp; GOPI KALYAN &nbsp;·&nbsp; 2026</sub>

<br><br>

</div>
