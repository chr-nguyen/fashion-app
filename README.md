# Layer Lab

`Layer Lab` is now an Astro app with a React-powered styling studio. Users can drag in garment photos or outfit shots, run a lightweight client-side cutout step, and combine the resulting layers on either a mannequin or an uploaded reference model.

## Stack

- `Astro` for the app shell and page delivery
- `React` for the interactive styling studio
- Browser `canvas` APIs for local cutout and look composition
- Google `Gemini` image generation through a secure Astro API route for AI try-on renders

## Running it

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env
```

Set `GOOGLE_API_KEY` to your Google Gemini key. The default model is `gemini-3-pro-image-preview`, which matches Nano Banana Pro Preview.

3. Start the dev server:

```bash
npm run dev
```

4. Build for production:

```bash
npm run build
```

## Structure

- [`src/pages/index.astro`](./src/pages/index.astro): Astro entry page
- [`src/layouts/BaseLayout.astro`](./src/layouts/BaseLayout.astro): shared document shell
- [`src/components/LayerLabStudio.jsx`](./src/components/LayerLabStudio.jsx): main React experience
- [`src/components/Dropzone.jsx`](./src/components/Dropzone.jsx): reusable upload dropzone
- [`src/components/LayerCard.jsx`](./src/components/LayerCard.jsx): garment layer controls
- [`src/lib/layer-lab.js`](./src/lib/layer-lab.js): image processing, defaults, and canvas rendering helpers
- [`src/pages/api/try-on.js`](./src/pages/api/try-on.js): secure server-side Gemini proxy for try-on generation
- [`src/styles/global.css`](./src/styles/global.css): global styling
- [`.env.example`](./.env.example): Gemini API configuration template

## What it does today

- Drag-and-drop upload for multiple clothing images
- Optional reference model upload
- Local "heuristic cutout" pipeline that removes simple backgrounds and crops to the detected outfit
- Per-layer controls for category, source type, scale, offsets, rotation, opacity, visibility, and removal
- Virtual mannequin preview and PNG export
- Gemini-powered AI try-on generation from the uploaded model photo plus the visible garment layers

## Current limitation

The cutout step is still heuristic, and the Gemini try-on render is generative rather than deterministic garment transfer. It works well as a prototype, but it is not yet ML-grade segmentation or exact retail-fit simulation.
