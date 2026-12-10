# Nimbus — Cloud-Themed Spotify Web Client

Nimbus is a cloud-shaped music player built with React, TypeScript, Tailwind CSS, Three.js, and Framer Motion, supporting both full-stack Express (`server.ts`) and static **GitHub Pages** deployment.

## Deploy to GitHub Pages

1. Push this repository to GitHub with `main` as your default branch.
2. In your GitHub repository, go to **Settings > Pages** and set **Build and deployment > Source** to **GitHub Actions**.
3. *(Optional for Spotify Login on GitHub Pages)*:
   - Create an app at [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
   - Add your GitHub Pages callback URL to **Redirect URIs**:
     `https://<your-username>.github.io/<your-repo>/auth-callback.html`
   - In GitHub **Settings > Secrets and variables > Actions > Variables**, add `VITE_SPOTIFY_CLIENT_ID` with your Spotify App Client ID (secret-free PKCE is used automatically on static hosting).
4. Push to `main` (or trigger **Actions > Deploy Nimbus to GitHub Pages > Run workflow**).

## Local Development

```bash
npm install --legacy-peer-deps
npm run dev
```
