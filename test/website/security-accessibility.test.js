import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../src/website/', import.meta.url);
const pages = ['index.html', 'pages/help.html', 'pages/contact/contact.html', 'pages/privacy.html', 'pages/terms.html'];

test('every website page uses a restrictive content policy and skips repeated navigation', async () => {
  for (const path of pages) {
    const html = await readFile(new URL(path, root), 'utf8');
    const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
    assert.ok(csp, path);
    const directives = new Map(csp.split(';').map(value => {
      const [name, ...sources] = value.trim().split(/\s+/);
      return [name, sources.join(' ')];
    }));
    for (const name of ['default-src', 'object-src', 'base-uri', 'worker-src']) {
      assert.equal(directives.get(name), "'none'", path);
    }
    for (const name of ['script-src', 'style-src', 'img-src', 'font-src', 'connect-src']) {
      assert.equal(directives.get(name), "'self'", path);
    }
    const formOrigin = path.endsWith('contact.html') ? 'https://docs.google.com' : "'none'";
    assert.equal(directives.get('frame-src'), formOrigin, path);
    assert.equal(directives.get('form-action'), formOrigin, path);
    assert.match(html, /<meta name="referrer" content="no-referrer">/);
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(html, /\s(?:on[a-z]+|style)="/i);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i);
    assert.doesNotMatch(html, /(?:href|src|action)="http:/i);
    assert.match(html, /<body><a class="skip-link" href="#main-content">Skip to content<\/a>/);
    assert.match(html, /<main id="main-content" tabindex="-1">/);
    for (const match of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
      assert.match(match[0], /rel="noopener noreferrer"/);
    }
  }
});

test('contact status has an accessible live region and labels distinguish required fields', async () => {
  const html = await readFile(new URL('pages/contact/contact.html', root), 'utf8');
  assert.match(html, /id="form-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /<label for="contact-category">Category \(required\)<\/label>/);
  assert.match(html, /<label for="contact-message">Message \(required\)<\/label>/);
  assert.match(html, /<form[^>]*action="https:\/\/docs\.google\.com\/forms\/d\/e\/[^"]+\/formResponse"/);
  assert.match(html, /<iframe[^>]*referrerpolicy="no-referrer"/);
});

test('website canonical URLs match public routes while remaining noindex', async () => {
  for (const path of pages) {
    const html = await readFile(new URL(path, root), 'utf8');
    const route = path === 'index.html' ? '' : path.split('/').at(-1);
    const expected = 'https://hayness666.github.io/link-embedder/' + route;
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)];
    assert.equal(canonical.length, 1, path);
    assert.equal(canonical[0][1], expected, path);
    assert.equal(html.match(/<meta property="og:url" content="([^"]+)">/)?.[1], expected, path);
    assert.match(html, /<meta name="robots" content="noindex">/);
  }
});

test('share preview descriptions consistently lead with video playback and tracking removal', async () => {
  const expected = 'Play videos directly in Discord with rich previews for supported links. Known tracking parameters are automatically removed.';
  for (const path of pages) {
    const html = await readFile(new URL(path, root), 'utf8');
    for (const tag of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      assert.ok(html.includes('<meta ' + tag + ' content="' + expected + '">'), path + ': ' + tag);
    }
    assert.doesNotMatch(html, /Clean links\. Better Discord previews\./);
    if (path === 'index.html') {
      assert.match(html, /<h1>Playable previews\.<br>Cleaner links\.<\/h1>/);
      assert.ok(html.includes('<p class="lead">' + expected + '</p>'));
    }
  }
});
