# Jociana Bolos — site

Site one-page da [@jocianabolos](https://www.instagram.com/jocianabolos/): um bolo 3D em WebGL que flutua, escorre cobertura e tem um olho que segue o visitante. Ao rolar a página, as camadas se separam e outros olhos se abrem.

## Stack

- HTML + CSS + JavaScript puro (sem build)
- [Three.js](https://threejs.org) r170, incluído em `vendor/` (não depende de CDN)
- Shaders injetados via `onBeforeCompile` para a cobertura "respirar"
- Canvas 2D por cima para o cursor-olho e as gotas de cobertura

## Rodar localmente

```bash
npx serve .
# ou
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Precisa de servidor local por causa dos ES modules (abrir o arquivo direto com `file://` não funciona).

## Publicar no GitHub Pages

Settings → Pages → Source: `Deploy from a branch` → `main` / `/ (root)`.

## Acessibilidade

Respeita `prefers-reduced-motion` (desliga animações CSS, reduz partículas). Em telas de toque o cursor normal volta.
