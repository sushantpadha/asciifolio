# asciifolio

A one-page portfolio template for GitHub Pages with a retro ASCII look. You write the page in plain
Markdown, and the template does the styling: an ASCII banner, `+--[ Section ]----` headings, dotted
rows, boxed featured projects, keyboard shortcuts and optional badges.

No custom plugins, so GitHub Pages builds it on its own; there's no workflow to set up.

## Use it

**As a remote theme** (your repo holds only your content, and gets template updates):

```yaml
# _config.yml in your site repo
remote_theme: sushantpadha/asciifolio
plugins:
  - jekyll-remote-theme
markdown: kramdown
kramdown:
  input: GFM
  hard_wrap: false
```

**As a copy**: press "Use this template" on GitHub, then edit `index.md` and `_config.yml`.

## Page settings (front matter of `index.md`)

```yaml
---
layout: folio
title: Your Name                         # tab title, and the hidden page heading
sections: [Projects, Experience, Interests]  # jump bar; press 1-9 to jump, 0 for the top
banner: |2                               # ASCII art; "|2" keeps leading spaces, indent each line by 2
   _   _ _ _
  | | | (_) |
  | |_| | | |
  |  _  | |_|
  |_| |_|_(_)
intro: One or two sentences under the banner. Markdown works here.
badges: false                            # optional: hide badges on this page
---
```

Each name in `sections` must match a `## Heading` in the page.
Any figlet tool makes banners, for example `pip install pyfiglet` then `pyfiglet -f standard "Hi!"`.

## Site settings (`_config.yml`)

```yaml
url: "https://you.github.io"      # used by the views badge
github_username: you              # used by the stars, followers and repos badges
folio:
  links:                          # shown under the intro and in the footer
    - label: GitHub
      url: https://github.com/you
      key: G                      # optional: Shift+G opens it
  badges:                         # each one is optional; false or missing hides all
    views: true                   # page views, counted by hits.sh
    stars: true                   # total stars on your repos, from shields.io
    followers: true
    repos: true                   # public repo count
  layout_badge: false           # a "use this layout" badge is shown by default; false hides it
  favicon: true                 # link /favicon.svg, /favicon.ico, /apple-touch-icon.png and /site.webmanifest from your repo root
  footer: "Last updated December 2026."
```

## Writing the page

Everything is standard Markdown (kramdown, which GitHub Pages uses). A few patterns get special styling:

| You write | You get |
|---|---|
| `## Projects` | A section heading drawn as `+--[ Projects ]------` |
| `### Course projects` | A small uppercase label |
| A list followed by `{: .featured}` | Double-ruled boxes; each item's first bold line is the title |
| `term` then `: description` | A row with dot leaders (a definition list) |
| A paragraph followed by `{: .lead}` | A dimmed lead-in line |
| `<div class="columns" markdown="1">` with two `<div markdown="1">` inside | Two columns |
| `![alt](icon.svg){: .icon}` | A small inline picture |
| A plain `- list` | Lines with `- ` bullets |

Featured boxes:

```markdown
- **[Project name](https://link)**
  What it is, in a sentence or two.
- **[Another one](https://link)**
  More text.
{: .featured}
```

Rows:

```markdown
[project-name](https://link)
: What it is.

2025
: **Role, Organization.** What you did.
```

## Look

Dark mode is amber on black, like an old CRT; light mode is warm paper. Both follow the system
setting. Colours, width and fonts are CSS variables at the top of `assets/css/folio.css`.

## Local preview

```bash
bundle exec jekyll serve      # with a Gemfile that has the github-pages gem
```
