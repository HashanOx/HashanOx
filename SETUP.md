# Setup guide

## 1. Create your GitHub profile repository

Create a **public** repository whose name exactly matches your GitHub username. Its root `README.md` becomes your profile README.

Upload the contents of this package to that repository, including the hidden `.github` directory.

## 2. Configure your details

Edit `config/profile-config.json`:

- `profile.githubUsername`: your GitHub username (currently `HashanOx`).
- `contact.email`: an email address you are comfortable publishing (currently configured).
- `contact.whatsapp`: your WhatsApp number in international format, digits only (currently configured).
- `technologies`: your technology list.
- `learning`: your current learning focus.
- `projects.public`: add public project details when ready.
- `theme`: customize the colors.

Never commit passwords, API keys, tokens, or private contact information to a public repository.

## 3. Generate SVG assets

Install Node.js 18 or newer, then run from the repository root:

```bash
node scripts/generate-assets.js
```

The generator uses Node.js built-in modules only; no npm installation is needed. It updates text, colors, and technology labels in the animated SVG assets and regenerates the theme-aware light/dark hero banners. Commit the generated SVG files.

## 4. Generate the live telemetry dashboard

The `## Live telemetry` section uses `assets/generated/activity.svg`, created from real public GitHub and npm data by:

```bash
node scripts/generate-live-dashboard.js
```

It uses GitHub's public API, contribution calendar and the npm registry (no npm install needed). Set `GITHUB_TOKEN` for higher API rate limits; the script never writes the token to any file.

The workflow `.github/workflows/refresh-profile.yml` refreshes `assets/generated/activity.svg` daily at 03:17 UTC, on manual dispatch, and when the generator or config changes. If a generated update cannot be pushed, open Settings → Actions → General → Workflow permissions and allow read and write permissions.

For a full local refresh, run both generators:

```bash
npm run build
```

## 5. Configure README links

This repository is already configured with HashanOx, the public email and the WhatsApp contact. If you fork or reuse this profile package, replace those links with your own details. For WhatsApp, use the full international number with country code, without `+`, spaces or punctuation. If you do not want a contact method public, remove its link and badge rather than leaving a placeholder.

The JSON configuration customizes the animated banner and technology ticker while preserving their animation effects. The ticker supports up to 8 technology labels. README Markdown links must still be updated manually.

## 6. Enable the contribution snake

The workflow is `.github/workflows/snake.yml`.

1. Push the workflow to your profile repository.
2. Open the repository's **Actions** tab and enable Actions if prompted.
3. Run **Generate contribution snake** manually once.
4. If publishing is denied, open Settings → Actions → General → Workflow permissions and allow read and write permissions.
5. Confirm that the workflow creates the `output` branch.
6. The README uses a theme-aware `<picture>` with `HashanOx/HashanOx/output/github-contribution-grid-snake-dark.svg` for dark mode and `HashanOx/HashanOx/output/github-contribution-grid-snake.svg` for light mode; replace both username parts if you reuse this profile package under another account.

The workflow also runs daily. It uses the repository owner as the GitHub username.

## 7. Live data and third-party services

The `Live telemetry` dashboard is generated in this repository, so there is no third-party statistics card service involved. It reads the public GitHub API, the public contribution calendar HTML and the npm registry; if the contribution calendar or API is temporarily unavailable, the generator falls back to public events or existing zero-value windows and logs a warning. Re-run the workflow from the Actions tab if a refresh fails.

Other external assets in the README are the typing header, shields.io badges and the snake SVGs served from this repository's `output` branch. These services can be rate-limited or cached; the profile remains readable if they are unavailable.

## 8. Mobile and animation notes

The README uses fluid-width images, short text blocks, and avoids wide tables. Check the published profile in the GitHub mobile app and a desktop browser.

GitHub sanitizes README content and does not execute custom JavaScript or CSS. SVG animation support can vary between clients and caching layers. The profile remains readable when animations are static or external services are unavailable.


## Animation notes

The local SVG assets include animated gradient strokes, ambient glow, moving scan light, pulsing nodes, drifting particles, orbiting comets, a looping technology ticker, a theme-aware light/dark hero banner, an orbiting `@hashanox/sdk` diagram, a live telemetry dashboard, and animated mindset/closing accents. Subtle animated `@hashanox/sdk` signatures appear in the section divider, terminal title bar, focus grid, technology showcase, private-work panel, mindset panel, live telemetry footer and closing footer so the branding is present throughout without taking over the content. GitHub sanitizes SVG content and rendering can vary by client; check the profile on both desktop and mobile after publishing. The README uses local SVGs so the core visual effects do not depend on a third-party animation host.
