# Contributing

Thank you for helping improve Ruqyah. Contributions to the static website,
documentation, accessibility, and carefully sourced content are welcome.

## Before you start

- For a substantial change, open an issue first so the scope can be discussed.
- Use the issue forms for bugs, feature ideas, or source/content corrections.
- Do not report security vulnerabilities in a public issue. Follow
  [SECURITY.md](SECURITY.md) instead.

## Set up locally

The site is a static HTML, CSS, and JavaScript project. From the repository
root:

```sh
npm ci
python -m http.server 8000
```

Then open `http://localhost:8000/`. Alternatively, on Windows you can run:

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\serve.ps1
```

## Make and verify changes

- Keep changes focused and follow the surrounding HTML, CSS, and JavaScript
  style.
- Edit readable source files, not generated `.min.*` files. After changing
  JavaScript or shared layout styles, regenerate the checked-in bundles with
  `npm run build:assets`.
- If you change Tailwind inputs or utilities, run `npm run build:css`.
- Run the automated Node tests:

  ```sh
  node --test tests/audio-player-placement.test.js tests/page-performance.test.js tests/sia-endpoint.test.js
  ```

- For visual or interaction changes, also test the affected page at a narrow
  and a wide viewport, and check keyboard operation and reduced-motion
  behavior where relevant.
- Never commit credentials, `.env` files, private user data, or generated
  dependency/build directories.

## Scripture, research, and media

For a correction to Qur'anic text, translation, transliteration, hadith, or a
scholarly reference, include the page and passage, the proposed correction, and
enough source detail for another reader to verify it (for example, the work,
edition, volume/page, or a stable URL). Do not rely on an unsourced
AI-generated answer as the sole evidence.

The repository's MIT license applies to software as described in `LICENSE`.
Articles, translations, audio, video, images, and other third-party material
may have separate rights or terms. For new assets, include their source,
license or permission, and attribution; do not assume that the repository's
software license covers them.

## Pull requests

Use the pull request template. Explain the problem and the approach, list the
checks you ran, and link any related issue. A maintainer may ask for revisions
or additional source information before merging.
