# Antonio Bologna — portfolio

A one-page portfolio of my apps: **Nyxen**, **Noctune**, **OmniHub**, **Piccasso** and **Mirra**.

- The hero is a hand-written Three.js scene: a ring of real app screenshots, bent to the ring's
  curve. Drag to spin, hover to name a screen, click to jump to that app. It falls back to a static
  collage without WebGL and rests under reduced motion.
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
assets/js/scene.js    the Three.js hero ring
assets/img/           screenshots from each app (tex-* are the 3D textures)
assets/media/         Piccasso's guided-drawing clip
```
