# Vesalius3D

Interactive 3D human anatomy for students (skeletal and muscular systems). React, Vite, Tailwind, Three.js (react-three-fiber).

## Run

```
npm install
npm run dev
```

`npm run build` makes a production build; `npm run lint` runs ESLint.

## Structure

- `src/` app code (components, hooks, store, data)
- `public/models/` 3D models served as static files
- `scripts/` model processing scripts (`scripts/source/` holds the source model)
- `api/chat.js` serverless chatbot endpoint (Vercel). Keep API keys in `.env.local`, never in Git.
