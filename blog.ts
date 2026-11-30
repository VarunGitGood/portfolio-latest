import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import matter from "gray-matter";
import MarkdownIt from "markdown-it";
import anchor from "markdown-it-anchor";
import taskLists from "@hackmd/markdown-it-task-lists";
import shiki from "@shikijs/markdown-it";
import content from "./src/content.json" with { type: "json" };

/**
 * The blog: markdown in src/posts/*.md, rendered at build time into plain HTML
 * pages at /blog/ and /blog/<slug>/. Not part of the canvas app - each page is
 * its own Vite HTML entry that links one stylesheet and, only when the post has
 * a ```mermaid block, one small script. Also emits /rss.xml, /sitemap.xml,
 * /robots.txt, /404.html, and two JSON files: /blog/posts.json (the list the
 * in-frame Blogs tab renders) and /blog/corpus.json (every post's markdown, which
 * functions/ask.ts reads through env.ASSETS so the assistant can answer from it).
 * Without a 404.html, since without one Pages treats the site as a SPA
 * and answers every unknown path (robots.txt included) with index.html and a 200.
 *
 * The pages are virtual: nothing is written into the source tree. Build feeds
 * them to Rollup through resolveId/load; dev serves them from a middleware.
 */

const POSTS_DIR = "src/posts";
const WPM = 220;

const c = content as unknown as {
  name: string;
  siteUrl: string;
  blog: { url: string; title: string; description: string };
};
const site = c.siteUrl.replace(/\/$/, "");

interface Post {
  title: string;
  date: Date;
  description: string;
  tags: string[];
  slug: string;
  canonical?: string;
  draft: boolean;
  minutes: number;
  html: string;
  /** the markdown body, for the assistant */
  text: string;
  mermaid: boolean;
}

const esc = (s: unknown): string =>
  String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

const fmtDate = (d: Date): string =>
  d.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

let mdPromise: Promise<MarkdownIt> | undefined;
function markdown(): Promise<MarkdownIt> {
  return (mdPromise ??= (async () => {
    const md = new MarkdownIt({ html: true, linkify: true, typographer: true });
    md.use(
      await shiki({
        theme: "vitesse-dark",
        langs: ["go", "ts", "js", "json", "yaml", "bash", "shell", "python", "rust", "sql", "diff", "proto", "dockerfile", "toml", "html", "css", "text"],
        fallbackLanguage: "text",
      }),
    );
    md.use(anchor, { level: [2, 3, 4], permalink: anchor.permalink.headerLink() });
    md.use(taskLists, { label: true });
    // ```mermaid is not code to highlight - it is a diagram the page renders client-side
    const fence = md.renderer.rules.fence!;
    md.renderer.rules.fence = (tokens, i, opts, env, self) =>
      tokens[i].info.trim() === "mermaid"
        ? `<pre class="mermaid not-prose">${esc(tokens[i].content)}</pre>\n`
        : fence(tokens, i, opts, env, self);
    return md;
  })());
}

async function loadPosts(root: string, includeDrafts: boolean): Promise<Post[]> {
  const md = await markdown();
  const dir = resolve(root, POSTS_DIR);
  const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  const posts: Post[] = [];
  for (const f of files) {
    const { data, content: body } = matter(readFileSync(resolve(dir, f), "utf8"));
    for (const k of ["title", "date", "description", "slug"]) {
      if (!data[k]) throw new Error(`${POSTS_DIR}/${f}: front matter is missing "${k}"`);
    }
    if (!/^[a-z0-9-]+$/.test(data.slug)) throw new Error(`${POSTS_DIR}/${f}: slug must be [a-z0-9-]+`);
    const date = new Date(data.date);
    if (isNaN(+date)) throw new Error(`${POSTS_DIR}/${f}: unparseable date "${data.date}"`);
    if (data.draft === true && !includeDrafts) continue;
    const html = md.render(body);
    posts.push({
      title: String(data.title),
      date,
      description: String(data.description),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      slug: data.slug,
      canonical: data.canonical,
      draft: data.draft === true,
      minutes: Math.max(1, Math.ceil(body.split(/\s+/).filter(Boolean).length / WPM)),
      html,
      text: body.trim(),
      mermaid: html.includes('<pre class="mermaid'),
    });
  }
  const seen = new Set<string>();
  for (const p of posts) {
    if (seen.has(p.slug)) throw new Error(`${POSTS_DIR}: duplicate slug "${p.slug}"`);
    seen.add(p.slug);
  }
  return posts.sort((a, b) => +b.date - +a.date);
}

const postUrl = (p: Post) => `${site}/blog/${p.slug}/`;

function page(o: {
  title: string;
  description: string;
  canonical: string;
  type: "website" | "article";
  head?: string;
  body: string;
}): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/png" href="/icon.png" />
    <title>${esc(o.title)}</title>
    <meta name="description" content="${esc(o.description)}" />
    <meta name="author" content="${esc(c.name)}" />
    <link rel="canonical" href="${esc(o.canonical)}" />
    <meta property="og:type" content="${o.type}" />
    <meta property="og:site_name" content="${esc(c.name)}" />
    <meta property="og:title" content="${esc(o.title)}" />
    <meta property="og:description" content="${esc(o.description)}" />
    <meta property="og:url" content="${esc(o.canonical)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${esc(o.title)}" />
    <meta name="twitter:description" content="${esc(o.description)}" />
    <meta name="theme-color" content="#050507" />
    <link rel="alternate" type="application/rss+xml" title="${esc(c.name)} · ${esc(c.blog.title)}" href="/rss.xml" />
    <link rel="stylesheet" href="/src/blog/blog.css" />${o.head ?? ""}
  </head>
  <body>
    <nav class="blog-nav"><a href="/">${esc(c.name)}</a><a href="/blog/">${esc(c.blog.title)}</a></nav>
    <main class="blog-main">
${o.body}
    </main>
  </body>
</html>
`;
}

const tagList = (tags: string[]) =>
  tags.length ? ` · <span class="tags">${tags.map((t) => `<span>#${esc(t)}</span>`).join(" ")}</span>` : "";
const meta = (p: Post) =>
  `<time datetime="${isoDay(p.date)}">${fmtDate(p.date)}</time> · ${p.minutes} min read${p.draft ? " · <b>draft</b>" : ""}`;

function indexPage(posts: Post[]): string {
  const items = posts
    .map(
      (p) => `      <li>
        <a href="/blog/${p.slug}/"><h2>${esc(p.title)}</h2></a>
        <p class="post-meta">${meta(p)}${tagList(p.tags)}</p>
        <p>${esc(p.description)}</p>
      </li>`,
    )
    .join("\n");
  return page({
    title: `${c.blog.title} · ${c.name}`,
    description: c.blog.description,
    canonical: `${site}/blog/`,
    type: "website",
    body: `      <h1 class="blog-title">${esc(c.blog.title)}</h1>
      <p class="blog-lede">${esc(c.blog.description)}</p>
      <ul class="post-list">
${items || "<li><p>Nothing here yet.</p></li>"}
      </ul>`,
  });
}

function postPage(p: Post): string {
  const head =
    `\n    <meta property="article:published_time" content="${p.date.toISOString()}" />` +
    p.tags.map((t) => `\n    <meta property="article:tag" content="${esc(t)}" />`).join("") +
    (p.mermaid
      ? `\n    <script type="module">import { renderMermaid } from "/src/blog/mermaid.ts"; renderMermaid(document.querySelectorAll("pre.mermaid"));</script>`
      : "");
  return page({
    title: `${p.title} · ${c.name}`,
    description: p.description,
    canonical: p.canonical ?? postUrl(p),
    type: "article",
    head,
    body: `      <a class="back" href="/blog/">← all posts</a>
      <article class="prose prose-invert">
        <h1>${esc(p.title)}</h1>
        <p class="post-meta">${meta(p)}${tagList(p.tags)}</p>
${p.html}
      </article>
      <a class="back" href="/blog/">← all posts</a>`,
  });
}

function rss(posts: Post[]): string {
  const items = posts
    .map(
      (p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${postUrl(p)}</link>
      <guid isPermaLink="true">${postUrl(p)}</guid>
      <pubDate>${p.date.toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
${p.tags.map((t) => `      <category>${esc(t)}</category>`).join("\n")}
    </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(c.name)} · ${esc(c.blog.title)}</title>
    <link>${site}/blog/</link>
    <description>${esc(c.blog.description)}</description>
    <language>en</language>
    <atom:link href="${site}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function sitemap(posts: Post[]): string {
  const urls = [
    { loc: `${site}/` },
    { loc: `${site}/blog/`, lastmod: posts[0] && isoDay(posts[0].date) },
    // a post canonical to another site is that site's page, not ours
    ...posts.filter((p) => !p.canonical).map((p) => ({ loc: postUrl(p), lastmod: isoDay(p.date) })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;
}

function notFound(): string {
  return page({
    title: `Not found · ${c.name}`,
    description: c.blog.description,
    canonical: `${site}/`,
    type: "website",
    head: `\n    <meta name="robots" content="noindex" />`,
    body: `      <h1 class="blog-title">404</h1>
      <p class="blog-lede">Nothing lives at this address. Try the <a href="/">portfolio</a> or the <a href="/blog/">${esc(c.blog.title.toLowerCase())}</a>.</p>`,
  });
}

/** Every page the blog serves, keyed by its URL path. */
async function render(root: string, includeDrafts: boolean): Promise<Map<string, string>> {
  const posts = await loadPosts(root, includeDrafts);
  const out = new Map<string, string>([["/blog/", indexPage(posts)]]);
  for (const p of posts) out.set(`/blog/${p.slug}/`, postPage(p));
  out.set("/rss.xml", rss(posts));
  out.set("/sitemap.xml", sitemap(posts));
  out.set("/robots.txt", `User-agent: *\nAllow: /\nDisallow: /ask\n\nSitemap: ${site}/sitemap.xml\n`);
  out.set("/404.html", notFound());
  const meta = (p: Post) => ({
    slug: p.slug,
    title: p.title,
    date: isoDay(p.date),
    minutes: p.minutes,
    description: p.description,
    tags: p.tags,
    url: postUrl(p),
  });
  out.set("/blog/posts.json", JSON.stringify(posts.map(meta)));
  out.set("/blog/corpus.json", JSON.stringify(posts.map((p) => ({ ...meta(p), text: p.text }))));
  return out;
}

export function blog(): Plugin {
  let config: ResolvedConfig;
  let pages = new Map<string, string>();
  // /blog/x/ <-> <root>/blog/x/index.html, the id Rollup names the output file by
  const idFor = (url: string) => resolve(config.root, url.endsWith(".html") ? `.${url}` : `.${url}index.html`);
  const isPage = (url: string) => url.endsWith("/") || url.endsWith(".html");

  return {
    name: "portfolio-blog",
    async config(userConfig, { command }) {
      if (command !== "build") return;
      const root = resolve(userConfig.root ?? process.cwd());
      pages = await render(root, false);
      const input: Record<string, string> = { main: resolve(root, "index.html") };
      for (const url of pages.keys()) {
        if (url === "/404.html") input["404"] = resolve(root, "404.html");
        else if (url.endsWith("/")) input[url.replace(/\W+/g, "-").replace(/^-|-$/g, "")] = resolve(root, `.${url}index.html`);
      }
      return { build: { rollupOptions: { input } } };
    },
    configResolved(resolved) {
      config = resolved;
    },
    resolveId(id) {
      for (const url of pages.keys()) if (isPage(url) && id === idFor(url)) return id;
    },
    load(id) {
      for (const [url, html] of pages) if (isPage(url) && id === idFor(url)) return html;
    },
    generateBundle() {
      for (const name of ["rss.xml", "sitemap.xml", "robots.txt", "blog/posts.json", "blog/corpus.json"]) {
        this.emitFile({ type: "asset", fileName: name, source: pages.get(`/${name}`)! });
      }
    },
    configureServer(server) {
      // dev renders on every request, drafts included, so an edit shows on reload
      server.watcher.on("all", (_e, file) => {
        if (file.startsWith(resolve(config.root, POSTS_DIR))) server.ws.send({ type: "full-reload" });
      });
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        if (!/^\/blog(\/[a-z0-9-]+)?\/?$|^\/(rss|sitemap)\.xml$|^\/blog\/(posts|corpus)\.json$/.test(path)) return next();
        if (path.startsWith("/blog") && !path.endsWith("/") && !path.includes(".")) {
          res.writeHead(301, { Location: `${path}/` }).end();
          return;
        }
        try {
          const all = await render(config.root, true);
          const body = all.get(path);
          if (!body) return next();
          const type = path.endsWith(".xml") ? "application/xml" : path.endsWith(".json") ? "application/json" : "";
          res.setHeader("Content-Type", type || "text/html");
          res.end(type ? body : await server.transformIndexHtml(path, body));
        } catch (e) {
          next(e);
        }
      });
    },
  };
}
