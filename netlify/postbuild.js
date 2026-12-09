#!/usr/bin/env node
'use strict'

// Post-build fixes applied to the built site before it is deployed.
//
// This runs from the GitHub Actions workflow, NOT as a Netlify build plugin.
// The site is deployed with nwtgck/actions-netlify, which uploads _build/html
// directly, so Netlify never runs a build and never executes the [[plugins]]
// or [[redirects]] in netlify.toml. Anything that must affect the live site
// has to happen here.

const fs = require('fs')
const path = require('path')

const SITE_URL = 'https://courses.brianjalaian.com'
const EXTENSIONS = new Set(['.html', '.xml', '.txt', '.json'])
const publishDir = process.argv[2] || '_build/html'

// 1. MyST stamps sitemap.xml, robots.txt and canonical URLs with the ephemeral
//    localhost preview server it runs during the build, ignoring BASE_URL.
function rewriteLocalhost(dir) {
  let count = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      count += rewriteLocalhost(full)
      continue
    }
    if (!EXTENSIONS.has(path.extname(entry.name))) continue
    const original = fs.readFileSync(full, 'utf8')
    // Build the regex per call: a /g regex keeps lastIndex between uses, so a
    // shared one would skip roughly half the files.
    const rewritten = original.replace(/http:\/\/localhost:\d+/g, SITE_URL)
    if (rewritten !== original) {
      fs.writeFileSync(full, rewritten)
      count += 1
    }
  }
  return count
}

// 2. The 36 published YouTube descriptions link to /modules/<dir>/, but MyST
//    serves every module overview at /index-N -- the pages are all named
//    index.md, so it de-duplicates the slugs. Those URLs are baked into
//    published video descriptions, so redirect rather than reword them.
function writeRedirects(dir) {
  const yml = fs.readFileSync('myst.yml', 'utf8')
  const dirs = [...yml.matchAll(/file: (modules\/[^/\s]+)\/index\.md/g)].map((m) => m[1])
  // Plain `301`, not Netlify's forcing `301!`: Cloudflare's _redirects
  // parser ignores any line it cannot parse, so the bang would silently
  // drop every rule. Nothing is served at these paths anyway, and
  // Cloudflare follows redirects whether or not an asset matches, so the
  // force flag buys nothing on either platform.
  const lines = dirs.map((d, i) => `/${d}/*  /index-${i + 1}  301`)
  fs.writeFileSync(path.join(dir, '_redirects'), lines.join('\n') + '\n')
  return dirs.length
}

// 3. Cookie consent + Google Analytics (assets/consent-analytics.js). GA4 property
//    "brianjalaian.com" (shared with the personal and lab sites; filter by hostname).
//    Loads only after the visitor accepts. Cloudflare Web Analytics runs via the zone.
const GA_ID = 'G-2M8K8LD50G'
function addAnalytics(dir) {
  fs.copyFileSync('assets/consent-analytics.js', path.join(dir, 'consent-analytics.js'))
  const tag = `<script src="/consent-analytics.js" data-ga="${GA_ID}" defer></script>`
  let count = 0
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (path.extname(entry.name) !== '.html') continue
      const html = fs.readFileSync(full, 'utf8')
      if (html.includes(tag) || !html.includes('</head>')) continue
      fs.writeFileSync(full, html.replace('</head>', tag + '</head>'))
      count += 1
    }
  }
  walk(dir)
  return count
}

const rewritten = rewriteLocalhost(publishDir)
const redirects = writeRedirects(publishDir)
const tagged = addAnalytics(publishDir)
console.log(`postbuild: rewrote localhost URLs in ${rewritten} file(s); wrote ${redirects} redirect(s); added analytics to ${tagged} page(s)`)
