# asciifolio

A one-page portfolio template for GitHub Pages with a retro ASCII look. You write the page in plain
Markdown, and the template draws the rest: an ASCII banner, `+--[ Section ]----` headings, rows with
dot leaders, boxed featured projects, foldable sections, vim-style keyboard navigation with a command
palette, and optional badges.

It uses no custom plugins, so GitHub Pages builds it on its own and you need no workflow.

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
sections: [Projects, Experience, Interests]  # jump bar, and "Jump to" commands in the palette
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
  badges:                         # each one is optional; false or missing hides all
    views: true                   # page views, counted by hits.sh
    stars: true                   # total stars on your repos, from shields.io
    followers: true
    repos: true                   # public repo count
  background: plus              # plus (faint + grid, default), life (a looping Game of Life glider pattern) or none
  layout_badge: false           # a "use this layout" badge is shown by default; false hides it
  favicon: true                 # link /favicon.svg, /favicon.ico, /apple-touch-icon.png and /site.webmanifest from your repo root
  template: you/your-template-repo  # repo behind the palette's "Use this template" and "Star" commands; defaults to sushantpadha/asciifolio
  footer: "Last updated December 2026."
```

Each entry in `links` also becomes a "Go to" command in the palette, and a `mailto:` link adds a
"Copy email address" command. `github_username` adds a command that searches your GitHub account.

## Writing the page

Everything is standard Markdown (kramdown, which GitHub Pages uses). A few patterns get special styling:

| You write | You get |
|---|---|
| `## Projects` | A section heading drawn as `+--[ Projects ]------` |
| A click on a `##` heading | Folds the section (see "Folding" below) |
| `### Course projects` | A small uppercase label |
| A list followed by `{: .featured}` | Double-ruled boxes; each item's first bold line is the title |
| `term` then `: description` | A row with a line of ASCII dots between the two (a definition list) |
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

## Folding

Every `##` section folds when you click its heading, or press `Space` with the keyboard cursor on it.
A `{: .featured}` list that comes first in a section stays visible when the section is folded, so
you can pin your best items. Sections with a pinned list start folded. Sections without one fold
completely and start open. A link such as `#projects` opens the section it points at.

## Keyboard

The page shows one hint line at the bottom, `? help  : commands  / search`. Press `?` to see every key.
The cursor is a block that moves over any text on the page, and it works like vim's normal mode.

| Keys | What they do |
|---|---|
| `h j k l` or the arrow keys | Move left, down, up, right. A count repeats the move, so `5j` goes down five lines |
| `w` `b` `0` `$` | Move by word, and to the start or end of the line |
| `gg` `G` | Go to the top or the bottom |
| `{` `}` | Go to the previous or next paragraph |
| `[[` `]]` | Go to the previous or next heading |
| `Ctrl-d` `Ctrl-u` | Scroll half a page |
| `Tab` `Shift-Tab` | Go to the next or previous link |
| `Enter` `c` | Open the link under the cursor, or copy its URL |
| `Space` | Fold or unfold the section when the cursor is on its heading |
| `za` `zo` `zc` | Toggle, open or close the current section |
| `zR` `zM` | Open or close every section |
| `v` then `y` | Select text by moving, then copy it |
| `/` then `n` `N` | Search as you type, then step to the next or previous match |
| `gh` | Flash the cursor so you can find it |
| `:` or `Ctrl-Shift-P` | Open the command palette |
| `Esc` | Cancel a mode, clear the search, or close a popup |

### Command palette

The palette is a filtered list. Type a few words, move with `Tab` or the arrow keys, and press
`Enter`. It has these commands:

- "Go to" each link in `folio.links`.
- "Copy email address", for a `mailto:` link.
- "Search NAME's GitHub", which asks for a query and opens a GitHub search limited to your account.
- "Use this template" and "Star the template on GitHub", which point at `folio.template`.
- "Jump to" each name in `sections`.
- Go to the top or bottom, fold or unfold all sections, and show the help.

`Ctrl-Shift-P` also opens the palette in browsers that let a page use it. Firefox keeps it for
private windows, so use `:` there.

The keyboard code is `assets/js/vim.js`. It uses the browser's Selection API and has no dependencies.

## Look

Dark mode is amber on black, like an old CRT; light mode is warm paper. Both follow the system
setting. Colours, width and fonts are CSS variables at the top of `assets/css/folio.css`.

## Local preview

```bash
bundle exec jekyll serve      # with a Gemfile that has the github-pages gem
```

## Caveats

- "Star the template on GitHub" opens the repo page. A static page can't star a repo for you.
- "Use this template" works only if the repo named in `folio.template` is marked as a template in its GitHub settings.
- GitHub's repository search works logged out. Code search needs a login.
- The search highlight uses the CSS Custom Highlight API, so older browsers show only the selected match.
