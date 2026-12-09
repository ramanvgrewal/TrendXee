export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 16px/1.6 "Nunito Sans", system-ui, -apple-system, sans-serif; background: #1d1612; color: #ece4d6; color-scheme: dark; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 30rem; width: 100%; padding: 2rem; }
      .eyebrow { font-family: Lora, Georgia, serif; font-style: italic; color: #b8774f; margin: 0 0 0.25rem; }
      h1 { font-family: Lora, Georgia, serif; font-weight: 400; font-size: 2.5rem; line-height: 1.05; letter-spacing: -0.02em; margin: 0 0 0.75rem; }
      p { color: #b8ab98; margin: 0 0 1.75rem; }
      .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
      a, button { padding: 0.7rem 1.4rem; border-radius: 999px; font: inherit; font-weight: 600; font-size: 0.9rem; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #ece4d6; color: #1d1612; }
      .secondary { background: transparent; color: #ece4d6; border-color: #5a4b40; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load.</h1>
      <p>It's on our side, not yours. Try again, or head back to the board.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Back to the board</a>
      </div>
    </div>
  </body>
</html>`;
}
