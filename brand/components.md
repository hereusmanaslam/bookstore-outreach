# muunoob proposal — component kit

Copy-paste building blocks for assembling a **bespoke** bookstore proposal HTML.
Every proposal pulls from this kit but the *sections, problems, and copy vary per store*.
Styles live in [`brand.css`](./brand.css). Render to PDF with `bin/render.mjs`.

> **Golden rule:** Diagnose only what you actually observed on the store's site.
> Flag problems in RED (`.card.now`), solutions in mint/green (`.card.fix`).
> Any number in a chart must be a labelled **industry benchmark**, never an invented
> metric about the store.

---

## 1. Document head (always the same)

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{{Store}} — Website Modernization Proposal · muunoob studios</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../../brand/brand.css">
</head>
<body>
  <!-- pages go here -->
</body>
</html>
```

> The `../../brand/brand.css` path assumes the HTML lives in `outbox/<slug>/proposal.html`.
> The logo is referenced as `../../brand/muunoob-logo.png` from there.
> For a fully self-contained file (e.g. emailing the HTML), inline `brand.css` inside a
> `<style>` tag and base64-embed the logo instead.

## 2. Page wrapper + footer

Each printed page is one `<section class="page">`. End every page with a footer:

```html
<section class="page">
  ...
  <div class="foot"><span><b>muunoob studios</b> · {{Store}} Proposal</span><span>Page N</span></div>
</section>
```

## 3. Cover (page 1)

```html
<section class="page cover">
  <div class="cover-inner">
    <div class="cover-top">
      <img src="../../brand/muunoob-logo.png" alt="muunoob studios" />
      <div class="brand">muunoob studios<span>Transforming ideas into digital reality</span></div>
    </div>
    <div class="cover-mid">
      <span class="cover-eyebrow">Proposal</span>
      <h1>{{One-line hook, e.g. Bringing {{Store}}}} <em>online</em> — beautifully.</h1>
      <div class="cover-date">{{Month Year}} &nbsp;·&nbsp; Website Modernization</div>
      <p class="cover-sub">{{One warm sentence specific to this store}}</p>
    </div>
    <div class="cover-meta">
      <div><div class="k">Prepared By</div><div class="v">Muunoob Studios<small>Web · App · E-commerce · Automation</small></div></div>
      <div><div class="k">Prepared For</div><div class="v">{{Store}}<small>{{City, ST · Est. YYYY if known}}</small></div></div>
    </div>
  </div>
  <svg class="cover-waves" viewBox="0 0 794 320" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0,150 C190,80 430,175 794,72 L794,320 L0,320 Z" fill="#63C3A4"/>
    <path d="M0,205 C220,140 480,225 794,142 L794,320 L0,320 Z" fill="#446C33"/>
    <path d="M0,252 C250,205 530,272 794,212 L794,320 L0,320 Z" fill="#33521f"/>
  </svg>
</section>
```

## 4. Section heading block

```html
<div class="sec-head">
  <div class="eyebrow">{{Kicker}}</div>
  <h2 class="sec">{{Section headline}}</h2>
  <p class="lead" style="margin-top:6px">{{Optional intro sentence}}</p>
</div>
```

## 5. Stats row (muunoob credibility — reuse verbatim)

```html
<div class="stats">
  <div class="stat"><div class="num">150+</div><div class="lbl">Projects delivered</div></div>
  <div class="stat"><div class="num">50+</div><div class="lbl">Happy clients</div></div>
  <div class="stat"><div class="num">10+</div><div class="lbl">Years of experience</div></div>
  <div class="stat"><div class="num">99%</div><div class="lbl">Client satisfaction</div></div>
  <div class="stat"><div class="num">3×</div><div class="lbl">Average ROI improvement</div></div>
  <div class="stat"><div class="num">80%+</div><div class="lbl">Manual work automated</div></div>
</div>
```

## 6. Problem → Solution card (the core "what we found" unit)

One per observed issue. **RED = now, mint = fix.** Number them.

```html
<div class="issue">
  <div class="issue-title"><div class="issue-num">{{N}}</div><h3>{{Problem in plain words}}</h3></div>
  <div class="ps">
    <div class="card now"><div class="tag">How it is now</div><p>{{What you literally saw on the site. Quote disclaimers in <b>bold</b>.}}</p></div>
    <div class="card fix"><div class="tag">How we'll fix it</div><p>{{The muunoob solution, concrete and benefit-led.}}</p></div>
  </div>
</div>
```

## 7. Solution list (icon rows)

```html
<div class="sol">
  <div class="ico">{{inline SVG, 20x20, stroke=currentColor stroke-width=2}}</div>
  <div><h4>{{Solution title}}</h4><p>{{One-sentence benefit}}</p></div>
</div>
```

Handy inline SVGs (paste inside `.ico`):
- Cart: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3h2l2 12h11l2-8H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>`
- Phone/app: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="11" y1="18" x2="13" y2="18"/></svg>`
- Calendar: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>`
- Search: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg>`
- Grid: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`

## 8. Service chips (cross-sell — pick the relevant ones)

```html
<div class="services">
  <div class="svc"><h4>{{Service}}</h4><p>{{Tailored one-liner}}</p></div>
  ...
</div>
```
muunoob's full service menu (authoritative — exact items from muunoobstudios.com nav). Pick the
specific services that fit the lead; pitch a combination across categories when warranted.

**Development — Building Digital Excellence**
- *Web, App & System Development:* Website Design & Development · Web Application Development ·
  Mobile App Development (iOS & Android) · SaaS Product Development · Custom Software Development
- *E-Commerce & Platforms:* Shopify Development & Optimization · WooCommerce Development ·
  Custom E-Commerce Solutions · Payment Gateway Integration
- *Backend & Infrastructure:* API Development & Integration · Third-Party System Integrations ·
  Database Architecture & Optimization · Cloud Deployment & Hosting Setup
- *Performance & Security:* Website Speed Optimization · Security Hardening & Data Protection ·
  Maintenance & Support · Scalability & Performance Consulting

**Business Analytics — Data-Driven Business Transformation**
- *Business Solutions:* Business Process Analysis & Optimization · Operations & Workflow Design ·
  CRM Implementation & Optimization · HR & Resource Management Systems · Property Management Systems ·
  Event & Booking Management Systems · Portfolio & Investment Management Systems ·
  Digital Marketing & Content Production Systems
- *Technology & Automation Solutions:* RevOps Strategy & Implementation · AI-Powered Business
  Automation · Workflow Automation (Zapier, Make, Custom) · Low-Code / No-Code Development ·
  Custom API & System Integration · Project Management Systems Setup ·
  Data Analytics, Reporting & Dashboards · SOP Development & Team Training

**Creative — Design That Captivates**
- *Branding & Graphic Design:* Logo Design & Brand Identity · UI/UX Design for Web & Apps ·
  Social Media Design · Ad Creatives & Campaign Assets · Pitch Decks & Business Presentations ·
  Print & Packaging Design
- *Video & Content Production:* Video Editing (Long-Form & Short-Form) · Podcast Editing &
  Production · Social Media Reels & Shorts · Motion Graphics & Animations ·
  YouTube & Content-Driven Video Editing

Vertical fits worth remembering: bookstores/cafés → Event & Booking Management Systems;
real estate → Property Management + Portfolio & Investment Management Systems; any lead →
Social Media Design + Reels/Shorts for content, Digital Marketing & Content Production Systems
for ongoing marketing.

## 9. Case studies (use the two book-relevant ones)

```html
<div class="case">
  <div class="case-head"><h3>Gulistan-e-Kutub</h3><span class="pill">Online Bookstore · E-commerce</span></div>
  <p>A complete online bookstore — browsable catalogue, live inventory, search by author and genre, and a smooth, secure checkout.</p>
  <div class="relevance"><b>Why it matters to you →</b> {{tie to this store's #1 problem}}</div>
</div>
<div class="case">
  <div class="case-head"><h3>Fast Read</h3><span class="pill">AI Book Platform</span></div>
  <p>An AI-powered book-writing and reading platform with a polished, content-rich, app-like experience across devices.</p>
  <div class="relevance"><b>Why it matters to you →</b> {{tie to discovery / reading experience}}</div>
</div>
```

## 10. Benchmark charts (inline SVG) + mandatory disclaimer

Reuse the two SVG charts from the reference proposal (bounce-vs-loadtime, steps-to-buy).
Wrap each in `.chartwrap` inside `.two-charts`. **Always** follow with:

```html
<p class="note">Figures above are published industry benchmarks shown to illustrate the
impact of speed and friction — not measurements of your current site. We'll establish your
real baseline during Discovery.</p>
```

## 11. Projected Impact table

```html
<table class="impact">
  <tr><th>Area</th><th>What changes for {{Store}}</th></tr>
  <tr><td>{{Area}}</td><td>{{Outcome with an <span class="up">upside phrase</span>}}</td></tr>
  ...
</table>
```

## 12. Roadmap (4 phases — reuse)

```html
<div class="road">
  <div class="ph"><div class="dot">1</div><h4>Discovery</h4><div class="wk">Weeks 1–2</div><p>...</p></div>
  <div class="ph"><div class="dot">2</div><h4>Design</h4><div class="wk">Weeks 2–4</div><p>...</p></div>
  <div class="ph"><div class="dot">3</div><h4>Build</h4><div class="wk">Weeks 4–8</div><p>...</p></div>
  <div class="ph"><div class="dot">4</div><h4>Launch &amp; support</h4><div class="wk">Week 8+</div><p>...</p></div>
</div>
```

## 13. CTA (close every proposal — reuse, swap the subject line)

```html
<div class="cta">
  <h3>{{Outcome-framed question}}</h3>
  <p>{{Urgency tied to their specific lost opportunity}} Book a free 30-minute discovery call — no obligation.</p>
  <a class="cta-btn" href="mailto:business@muunoobstudios.com?subject={{url-encoded subject}}">📅 &nbsp;Book my free discovery call</a>
  <p style="margin-top:14px;font-family:'Sora','Segoe UI',sans-serif;font-style:italic;color:var(--mint)">— Awais Mughal, CEO &amp; Founder, Muunoob Studios</p>
  <div class="actions">
    <div class="act"><div class="b"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg></div><div><small>Email</small>business@muunoobstudios.com</div></div>
    <div class="act"><div class="b"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h4l2 5-3 2a14 14 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg></div><div><small>Phone</small>+92 332 8390963</div></div>
    <div class="act"><div class="b"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg></div><div><small>Web</small>www.muunoobstudios.com</div></div>
  </div>
</div>
```

---

## Brand facts (for copy)

- **Colors:** mint `#63C3A4`, mint-deep `#4FA98A`, forest `#446C33`, forest-deep `#33521F`,
  ink `#1A2620`, muted `#5d6b63`, cream `#F8FAF9`, danger `#C0392B`.
- **Fonts:** headings Sora (700/800), body Inter.
- **Tagline:** "Transforming ideas into digital reality."
- **Stats:** 150+ projects · 50+ clients · 10+ years · 99% satisfaction · 3× avg ROI · 80%+ automation.
- **Contact:** business@muunoobstudios.com · +92 332 8390963 · www.muunoobstudios.com
- **Sign-off:** Awais Mughal — CEO & Founder, muunoob studios.

## Suggested page flow (adapt per store)

1. Cover · 2. Opportunity + muunoob-at-a-glance (stats) · 3–4. What we found (problem/solution
cards + benchmark charts) · 5. Our solution (sol list + Projected Impact table) ·
6. Beyond the website (service chips) · 7. Case studies · 8. Roadmap + CTA.

Drop or merge pages when a store has fewer issues — a smaller, honest proposal beats padding.
