# Antonio Bologna — portfolio

A one-page portfolio of my apps: **Nyxen**, **Noctune**, **OmniHub**, **Piccasso** and **Mirra**.

- A hand-written Three.js scene sits behind the whole page: a ring of real app screenshots that
  flies together on load, follows the scroll, turns each app's screen into that section's picture
  slot and breaks apart behind the contact screen. Phones and reduced motion keep the hero ring
  only; without WebGL the page shows a static collage.
- `assets/js/wave.js` draws the console-style wave backdrop, which takes each app's colour.
- Blue/gold theme switch and background music with a pause control.
- Plain HTML, CSS and ES modules. No build step. Three.js is vendored in `assets/vendor/`.

## Run locally

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Publish on GitHub Pages

`.github/workflows/pages.yml` deploys the site on every push. Turn it on once:
**Settings → Pages → Build and deployment → Source: GitHub Actions.**
The site is then at `https://kerioxsx.github.io/Keiro-Portfolio/`.

## Structure

```
index.html            the page
assets/css/site.css   tokens, layout, components
assets/js/site.js     nav, hero entrance, word-highlight, video control
assets/js/scene.js    the Three.js scroll-story ring
assets/js/wave.js     the wave backdrop and nav clock
assets/js/music.js    the background song
assets/img/           screenshots from each app (tex-* are the 3D textures)
assets/media/         Piccasso's guided-drawing clip
```
