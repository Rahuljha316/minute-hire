# Hirely homepage: reference analysis (Stage 1.0)

Source: https://hirelysaas.framer.website/ (Framer template "Hirely SaaS Framer Template" by Onixtheme). Inspected 2026-11-28.

## How this was measured
- **Raw HTML:** `reference/raw/index.html` (server-rendered by Framer).
- **Computed styles:** dumped with headless Chrome (CDP, DPR 1) at 1440, 1024, 768 and 390px into `reference/raw/dump-{W}.json`. All px values below come from these dumps unless marked *estimate*.
- **Screenshots:** headless Chrome at exact widths, saved to `reference/screenshots/{1440,768,390}/NN-section.png`, plus `00-fullpage.png`. There is an extra set at `screenshots/1024/` because 768px falls in Framer's phone range (see breakpoints). Mobile-menu states are in `screenshots/{390,768}/mobile-menu-*.png`.
- **Interactions:** measured in real Chrome through Claude-in-Chrome (viewport 1536×730 at DPR 1.25) by sampling `getComputedStyle` every animation frame (rAF). The hero load sequence and the mobile menu were measured in headless Chrome, because the extension's window could not be resized to phone width.
- Colour hex values come from the computed `rgb()` values. Framer token names are listed in §1.1.

---

## 1. Global design tokens

### 1.1 Colours (Framer tokens defined on `body`)
| Role | Hex | Framer token |
|---|---|---|
| Ink / primary text, dark buttons | `#1C2035` | --token-2d1976ee… |
| Body / muted text | `#5F616C` | --token-9655ea90… |
| Light muted text | `#91939F` | --token-43bbc05f… |
| Nav link text (Home/Pages labels) | `#222222` | --token-68f1537e… |
| Accent green (CTA, hover bg, logo tile) | `#A4FF79` | --token-f03284df… |
| Pale green (open FAQ, App card alt, badges) | `#DDFFCD` | --token-2e4a89f4… |
| Light grey surface (cards, light buttons) | `#F9F9F9` | --token-f6665c6e… (SSR fallback `rgb(243,243,247)`; the computed value is #F9F9F9) |
| White | `#FFFFFF` | --token-b4a6a24a… |
| Mobile menu panel bg | `#E7E8EF` | --token-4b03b639… |
| Dropdown (mega-menu) bg | `#000000` | --token-7f934344… |
| Dropdown heading text | `#F0F0F0` | --token-3464e66c… |
| Dropdown link text / utility tile | `#A5A5A5` / `#252525` | --token-b7c8f136… / --token-5ec3b80b… |
| Shadow colour | `#1C20350F` (ink at 6%) | --token-f134b6e3… |
| Other tokens (not seen on homepage) | `#E2E4E9`, `#0099FF`, `#FFFFFFBF`, `#0000000D`, `#525866`, `red` | |
| Page background | `#FFFFFF` | |

**Gradients.** The soft green → cream → lavender washes in the Hero, Author and CTA sections are **bitmap images**, not CSS gradients:
- Hero background: `e04d4WPQCY488uJ2B4J0CSuII.webp` on desktop and tablet, `FplIXr2fplw92OJ50TSl4G9J0zk.webp` at 768 and 390.
- Author background: `Lwm1GJdEAMHmmBnJTpu5TxQRerc.webp`.
- CTA background: `OlyawsjCtkxJ3LBVqnRf2Mcn4JE.png`, a grainy texture.

### 1.2 Typography
Fonts are self-hosted on framerusercontent.com; there is no Google Fonts link. Framer registers each Creato cut as its own family, so the computed `font-weight` is always 400. Copy this approach with three `@font-face` families, or with one family at weights 400/500/700.

| Family | File | Used for |
|---|---|---|
| **Creato Display Medium** | `assets/fonts/CreatoDisplay-Medium.woff2` | Almost everything: headings, body, nav, buttons |
| **Creato Display Bold** | `assets/fonts/CreatoDisplay-Bold.woff2` | Card titles (22px / 18px), "Leo Geidt", "Newsletter" |
| **Creato Display Regular** | `assets/fonts/CreatoDisplay-Regular.woff2` | Footer link lists, dropdown links, "PURCHASE NOW" |
| **Inter 500** | `assets/fonts/Inter-500-latin.woff2` (Inter is also on Google Fonts) | Testimonial quote only; the newsletter input uses Inter 16px |

Type scale (font-size / line-height / letter-spacing). Columns are breakpoints.

| Style | ≥1200 (1440) | 810–1199 (1024) | 768 | 390 | Font |
|---|---|---|---|---|---|
| Display H1 (Hero, CTA) | 86 / 94.6 (1.1) / −2.58px (−3%) | 70 / 77 / −2.58 | 70 / 77 / −2.58 | 40 / 44 / normal | CD Medium, `#1C2035`, centred |
| Section H2 | 60 / 66 (1.1) / −1.8px (−3%) | 50 / 55 / −1.8 | 36 / 39.6 / normal | 32 / 35.2 / normal | CD Medium |
| Quote (H3) | 36 / 43.2 (1.2) / −1.08px | 30 / 36 / −0.9 | 26 / 31.2 / −0.78 | 26 / 31.2 / −0.78 | Inter 500, centred |
| Card title L | 22 / 30.8 (1.4) | 22 (Benefits) / 20 (Extra-features) | 22 / 18 | 22 / 18 | CD Bold |
| Card title S (H5, Key Features) | 18 / 25.2 (1.4) | 18 | 18 | 18 | CD Bold |
| Body / nav / button | 16 / 22.4 (1.4) | same | same | same | CD Medium |
| Footer links, dropdown links | 16 / 20.8 (1.3) | same | same | same | CD Regular |
| Small label (hero pill, badges, "Sign up", copyright) | 14 / 19.6 (1.4) | same | same | same | CD Medium |
| Dropdown column heading | 18 / 25.2 | — | 18 | 18 | CD Medium, `#F0F0F0` |

### 1.3 Layout and spacing
- **Container:** `max-width: 1310px; padding: 0 15px`, giving 1280px of content at 1440. The Features section container is `max-width: 1320px`. At widths below the max the container is full width with 15px gutters.
- **Section vertical padding:**

  | Width | Padding |
  |---|---|
  | 1440 | Hero `60px 0`; Benefits `100px 0`; all others `60px 0` |
  | 1024 | `50px 0` |
  | 768 / 390 | `40px 0` (Features stays at `60px 0`; Author `40px 0 60px`) |

- **Heading-block gaps:** container gap 60px (1440), 40px (1024 and below). Hero container `padding-top: 154px` and gap 76px (1440), `150px` (1024), `120px` and gap 50px (≤809).
- **Radii:**

  | Radius | Used on |
  |---|---|
  | 10px | Buttons, hero label pill, newsletter input |
  | 20px | Cards (App, Feature image boxes, FAQ items, Key Features items) |
  | 16px | FAQ answer box, Extra-features integration card, App card images |
  | 40px | CTA panel |
  | 16px | Nav dropdown |
  | 6px | Badges ("Smarter", "Integrates") |
  | 8px | PURCHASE NOW chip |

  The hero mockup card is 20px at desktop and 10px at ≤809.
- **Shadows:**

  | Element | Shadow |
  |---|---|
  | Hero label pill and "Book a demo" button | `0 14px 20px 0 rgba(28,32,53,0.06)` (both show as `rgba(0,0,0,.06)` in the hover snapshot) |
  | Hero mockup card, desktop | `0 -46px 80px 0 rgba(28,32,53,0.10)` |
  | Hero mockup card, phone | `0 5px 80px 0 rgba(28,32,53,0.10)` |

  Nothing else on the page has a shadow.

### 1.4 Breakpoints

| Range | Name | Nav |
|---|---|---|
| ≥1200px | Desktop | Full nav |
| 810–1199px | Tablet | Hamburger nav |
| ≤809px | Phone | Hamburger nav |

- These are the page-level breakpoints, taken from `@media (min-width:810px) and (max-width:1199.98px)` and `(max-width:809.98px)`.
- Some components also use their own breakpoints: 768/769, 640/639 and 568/567 (FAQ, footer, cards).
- **768px is in the phone range.** For example, the H2 is 36px at 768 but 50px at 1024.
- At 1024 the navbar is already the hamburger version, so the full nav appears only at ≥1200.

---

## 2. Sections in order
Measurements are for 1440 unless stated. The y positions are document offsets at 1440: Navbar 0–84 (fixed), Hero 0–1544, Benefits 1544–2251, Features 2251–5492, Author 5492–5915, App 5916–6934, Brand 6934–7156, Feature (Extra features) 7156–8228, FAQ 8229–8902, CTA 8902–9656, Footer 9656–9936. Total height: 9936 at 1440, 9494 at 1024, 8482 at 768, 7902 at 390.

Every "Try Hirely" / CTA button links to `./contact`.

### 2.0 Navbar (fixed)
Screenshots: `screenshots/*/01-navbar.png`.
- **Position:** `position: fixed`, top 0, z-index 3, full width.
- **Background:** solid `#FFFFFF`. There is no border and no shadow, and nothing changes on scroll (see §4).
- **Height:** 84px at desktop (padding 20px 0); 75px at ≤1199 (padding 24px 15px).
- **Desktop (≥1200):**
  - Logo `9mqX3gNRXdFSTIW2V1aLHXWaGI.svg` (92×27: a green #A4FF79 rounded tile with a dark glyph, plus the word "Hirely"), at x=80. Links to `./`.
  - Links, 16px CD Medium:

    | Label | Colour | Behaviour |
    |---|---|---|
    | **Home** | `#222` | Dropdown trigger, chevron icon `Pbi2TUBPn21Mwzrrn8x7wwK5jX8.svg` 14×14 |
    | **Pages** | `#222` | Dropdown trigger, same chevron |
    | **Features** | `#1C2035` | Links to `./features` |
    | **Company** | `#1C2035` | Links to `./company` |
    | **Resources** | `#1C2035` | Links to `./blogs` |

    Gap ≈ 24px (*estimate* from x positions 297, 382, 470, 557, 649). The links start at x=297.
  - Right side:
    - **Pricing** (`./pricing`): 81×44, bg `#F9F9F9`, radius 10, padding 11px 16px, text `#1C2035`.
    - **Contact** (`./contact`): 89×44, bg `#1C2035`, white text. Gap between the two buttons 16px.
- **Dropdowns (desktop) open on click**, not on hover. The chevron flips to point up (seen in the screenshot). They fade in with opacity 0→1 in about 180ms, ease-out, with no transform.
  - **Home:**
    - Small panel under the trigger.
    - Items "Home V1" (`./`) and "Home V2" (`./home-v2`), 16px CD Regular. The current page is `#1C2035`; the others are `#A5A5A5`.
    - White background. Item rows ≈ 40px.
  - **Pages:** a black mega-menu.
    - 504×278, bg `#000`, radius 16px, padding 25px 12px 22px 30px, with a 6px `#A4FF79` strip along the top edge.
    - Three columns. Headings are 18px CD Medium `#F0F0F0`:
      - **Pages:** Home V1 (`./`, white = current), Home V2, Feature (`./features`), Company, Article (`./blogs`).
      - **Inner Pages:** Pricing, Article Single (`./blogs/hiring-made-simple-with-our-new-ai-powered-candidate-matching`), Contact.
      - **Utility Pages:** a "404" tile (`./404`), 180×56, bg `#252525`, radius 10.
    - Link rows are 40px apart; link text is 16px CD Regular `#A5A5A5`.
- **Mobile/tablet (≤1199):**
  - Logo at the left (x=15).
  - Hamburger icon `WlmU8sm3MhU5F8rTJ5KFMfv3R0.svg` 26×26 at the right (x≈349). It crossfades to the close (X) icon `LgurPxHZIHzm4PLVPMN3ScdZlM.svg` 17×18.
  - The menu is described in §4.

### 2.1 Hero
Screenshots: `*/02-hero.png`.
- **Background:** image `e04d4…webp`, 1440×808 at the top, object-fit cover (a green glow at bottom-left and lavender at the right). At ≤809 the image is `FplIXr…webp`. A large translucent white rounded rectangle is visible behind the left of the heading; it is part of the bg image (*estimate*, not separately in the DOM).
- **Content** (centred column, starts 214px from the top at 1440):
  1. **Label pill:** "Simple and integrated HR tools". 14px CD Medium `#1C2035`, white bg, radius 10, padding 8px 12px, 216×36, shadow `0 14px 20px rgba(28,32,53,.06)`.
  2. **H1** in two lines (two separate Title elements): "Hirely, Simple" / "and hassle-free". 86/94.6, ls −2.58px, `#1C2035`. Gap to the pill 24px.
  3. **Paragraph:** "Simple payroll, integrated HR tools, and expert support, all in one place." 16/22.4 `#5F616C`, max-width 328px, centred.
  4. **Buttons**, gap 16px:
     - **"Try Hirely for free"** → `./contact`. 157×44, bg `#A4FF79`, text `#1C2035`.
     - **"Book a demo"** → `./contact`. 126×44, bg `#FFF`, shadow `0 14px 20px rgba(28,32,53,.06)`.
     - Both: radius 10, padding 11px 16px.
- **Dashboard mockup:**
  - A single image: `3G1rfzUNYT3vWyVXOhlq5p5r8.webp` (4244×3144 original).
  - Size and position: 1272×700, at y=798, x=84; radius 20px; `overflow: hidden`; shadow `0 -46px 80px rgba(28,32,53,.10)`.
  - It overlaps the bottom of the gradient. Section height is 1544.
  - **3D tilt:** the card starts at `perspective(1200px) rotateX(30deg)` and flattens as you scroll (§4).
- **At 1024:** H1 70px; mockup 1173×651.
- **At ≤809:**
  - H1 is 70px (at 768) and 40px (at 390); line breaks are the same ("Hirely, Simple / and hassle-free").
  - Buttons **stack vertically and centre**: "Try Hirely for free" above "Book a demo", gap ≈ 16px (*estimate* from the screenshot).
  - Mockup is 738×255 (768) and 360×255 (390), radius 10. It is cropped to 255px tall, showing the top of the dashboard, and appears flat in the screenshots.
- **Not part of the design:** the fixed "PURCHASE NOW" chip (`#A4FF79`, radius 8, 150×37, CD Regular 16) and the "Made in Framer" badge at the bottom-right are Framer template chrome. Both are captured in `11-template-badges.png`. **Recommend omitting them** in the clone.

### 2.2 Benefits
Screenshots: `*/03-benefits.png`. Section padding is 100px 0 at 1440.
- **Heading block** (centred):
  - Eyebrow "Benefits": 16px `#5F616C`.
  - H2 in two lines: "Save time" / "Stay compliant". 60/66, ls −1.8px.
  - Paragraph "Simple payroll, integrated HR tools, and expert support, all in one place." `#5F616C`, max-width 328px.
  - **Button "Try Hirely" + arrow** → `./contact`. 122×44, bg `#1C2035`, white text, radius 10, padding 11px 16px, gap 4px. Arrow icon `NMC9ISmEMh6Hub1PqL29rgx56E.svg`, 18×18.
- **Three benefit cards** in a row:
  - Each card is 324px wide. The cards sit at x=204, 558 and 912 (30px gaps); the row is ≈ 1032px wide and centred.
  - No background, border or shadow.
  - Each card is centred: a 30×30 line icon (dark outline), a 22px CD Bold title, then a 16px `#5F616C` description.

  | Icon | Title | Description |
  |---|---|---|
  | `6dM3NzpN…svg` (two overlapping circles) | **Fully Integrated** | "Connects with all major accounting software and pension schemes." |
  | `ypVEKHi7…svg` (4-point sparkle) | **Expert Support** | "Get fast, accurate help from HR and payroll professionals." |
  | `D1jYJ1uq…svg` (clock) | **Time-Saving** | "Run payroll in minutes, onboard employees easily, automate tasks." |

- **At 1024:** H2 50px; the cards stay in 3 columns (318px wide).
- **At ≤809:**
  - The heading block becomes **left-aligned**: eyebrow, H2 and button at x=15.
  - The cards **stack in one centred column** (324px wide, about 157px apart).

### 2.3 Key Features (sticky scroll)
Screenshots: `*/04-features.png`. Section height 3241 at 1440.
- **Layout:** a two-column row with gap 60px.
  - **Left column** (604px wide, x=75) is `position: sticky; top: 120px`. It contains:
    - Eyebrow "Key Features".
    - H2 "Hirely to match your HR and payroll needs." (left-aligned, 60px; wraps after "HR").
    - Paragraph "Concepts to fit your HR management app".
    - A dark "Try Hirely →" button.
    - Three stacked **feature items** (radius 20).
  - **Right column:** three image cards. Each is 615px wide, bg `#F9F9F9`, radius 20, padding 64px 100px, about 557–621px tall, with 750px between them in document flow. Each card is sticky at top 120, so each new card slides up and covers the previous one (stacking cards).

    | Card | Image | Original size | Contents |
    |---|---|---|---|
    | 1 | `gwIEOFO3LCxBK9cLQ3qUjAZdHQ.webp` | 800×852 | Calendar UI |
    | 2 | `5p1ZOSUPjUUsyivEDdnxgXYJzA.webp` | 800×672 | "UI Designer / Website Design" card with a green logo tile |
    | 3 | `vIngO9xI04yxuo8sndjCMzB0.webp` | 500×721 | "Harder Joss" profile card |

    Each image renders at 415×441, object-fit cover/contain.
- **Feature items:**
  - The active item is 152px tall: bg `#F9F9F9` (an inner "Bg" layer at opacity 1), padding 24px 0 103px 24px, showing the title and description.
  - Inactive items are 61px tall, padding 24px 0 12px 24px, with the Bg layer at opacity 0. The description is clipped by the height.
  - Titles are 18px CD Bold `#1C2035` (H5). Descriptions are 16px `#5F616C`; the active one is 486px wide, the hidden ones 400px.

  | # | Title | Description |
  |---|---|---|
  | 1 | Seamless workflows with Hirely | "Seamless Integration Across All HR Processes From recruitment to employee engagement, Hirely integrates all your HR processes into one platform." |
  | 2 | Unified HR Operations, Simplified | "Manage hiring, onboarding, payroll, and performance in one streamlined platform." |
  | 3 | Modern HR, Built for Growing Teams | "Scale your people operations with flexible tools designed to adapt as your company grows." |

- **Behaviour:** the active item follows scroll position as each image card reaches the sticky position. Clicking an item does nothing (no cursor change, no scroll). See §4.
- **At 1024:** the same two-column sticky layout (left 482px, H2 50px).
- **At ≤809:**
  - One column: the heading block, then the feature list (full width), then the image card (738/360 wide, padding 30px).
  - The full-page screenshots show only the first (calendar) image. All three images are in the DOM, so they are probably stacked at the same position (*not verified*; see Could not verify).

### 2.4 Author (testimonial)
Screenshots: `*/05-author.png`. 1440×423.
- **Background:** image `Lwm1GJdEAMHmmBnJTpu5TxQRerc.webp` (soft green at left, lavender at right).
- **Content** (centred):
  - Quote-mark icon `vbtfcAzvfZZsJREtLWRxqSNeNpY.svg`, 55×42, dark.
  - Quote (H3, Inter 500, 36/43.2, ls −1.08px, `#1C2035`): "Hirely has redefined the way I manage recruitment, employee engagement, and HR workflows." Each character is its own `<span>` for the scroll reveal (§4); unrevealed characters sit at opacity 0.2. Container gap 27px.
- **Attribution row** (centred, with a thin vertical divider between the two parts; *estimate*: 1px light line ~40px tall):
  - Left: the "attracts" logo `JrOUAUQNW3Tnxjlxrkf5xkNeAI.svg`, 114×20.
  - Right: "Leo Geidt" (16px CD Bold `#1C2035`) over "Founder" (16px CD Medium `#5F616C`).
- **Responsive:** the quote is 30px at 1024 and 26px at ≤809.

### 2.5 App
Screenshots: `*/06-app.png`.
- **Heading block** (centred):
  - Eyebrow "APP".
  - H2 "Make payroll a breeze." It wraps "Make payroll a / breeze." in a 449px-wide box.
  - Paragraph "Hirely connects with the tools you already use to make payroll a breeze."
  - Dark "Try Hirely →" button.
- **Two cards** in a row (gap 20px, centred, total width 1064):
  1. **App-card:**
     - 414×529, bg `#F9F9F9`, radius 20, padding 50px 30px 30px, gap 63px.
     - Image `O5jt3MDTqarMcEocltkL6IZ6Fc.webp` (269×298, radius 16): a "Tim David / Designer" payment card with a "Pay Now" green button. The image is a JPEG despite the .webp name.
     - Title "Accurate & timely payments" (22px CD Bold).
     - Text "Automatically calculate salaries, deductions, and bonuses to ensure employees."
  2. **App-card-alt:**
     - 630×529, bg `#DDFFCD`, radius 20.
     - Image `IVPglFa7KALqHqHYbT9WEKdu0Os.webp` fills the card (630×529, radius 16, cover). It is a dashboard crop that fades into the green at the bottom.
     - Bottom-left: title "Compliance made easy" and text "Stay aligned with local tax laws and labor regulations through built-in compliance features."
     - Bottom-right: a **white** "Try Hirely →" button (`#FFF` bg, arrow filter `invert(0.8)`). **Its `href` is null** (no link).
- **At 1024:** the two cards are side by side (427px and 507px images).
- **At ≤809:** the cards stack, full width (738/360).

### 2.6 Brand (logo marquee)
Screenshots: `*/07-brand.png`. Section height 222.
- **Line:** "Connect **4,200+** High performing team". 16px, centred, `#5F616C`, with "4,200+" in `#1C2035`.
- **Marquee row:** gap 105px between logos. Each logo is 20px tall.
  - Logos in order: "attracts" `7GuYx9u8…svg` (114w), "exon" `FaCvCSGk…svg` (87w), "elio" `oSMbogYg…svg` (48w), "relax." `fpEO9a4B…svg` (54w), "olab" `xhRYYml0…svg` (65w).
  - The list is repeated 4× (20 `<li>`).
  - The edges fade out with `mask-image: linear-gradient(to right, transparent 0%, #000 12.5%, #000 87.5%, transparent 100%)`.
- **Mobile:** the same marquee; section height 146.

### 2.7 Feature ("Extra features")
Screenshots: `*/08-feature.png`.
- **Heading block** (centred):
  - Eyebrow "EXTRA FEATURES".
  - H2 "Seamless operations and better outcomes." It wraps "Seamless operations / and better outcomes." in a 567px-wide box.
  - Paragraph "Say goodbye to spreadsheets and scattered systems. Keep detailed employee records." (359px wide).
  - Dark "Try Hirely →" button.
- **Two columns** (630px each, gap 20, from x=80):
  1. **Image-box** (630×399, bg `#F9F9F9`, radius 20, padding 70):
     - Image `nY2fm4gyM4iz99RhcdYKVueoMo.webp` (273×259): a notification card with a bell, "130 Attendance" and "April 23, 2025".
     - Below the box:
       - Badge **"Smarter"**: bg `#DDFFCD`, radius 6, padding 10px 14px, 14px text.
       - H4 "Smart Notifications & Reminders" (22px CD Bold).
       - Text "Stay ahead of critical tasks with automatic alerts and deadlines."
  2. **Image-box** (630×400, bg `#F9F9F9`, radius 16, padding 60px 0): an **orbiting integrations** graphic.
     - Centre: the Hirely app icon `ee7W7pKYMRf5ukrjvy0QTlk.svg`, 130×130 (100×100 at ≤809). It is a green gradient rounded square.
     - Around it, on a 390×390 ring ("Images", radius 100%), four white rounded tiles:
       - `QkCBqWAj…svg` (76)
       - `vGUov3Dk…svg` (76)
       - `lJl7HaBY…svg` (70, red "olab")
       - `bvJMKavE…svg` (70, "elio")
     - The ring rotates and the tiles counter-rotate (§4).
     - Below the box:
       - Badge **"Integrates"**.
       - H4 "Plug-and-play integrations with your favorite tools".
       - Text "Give employees control over their own data—from updating personal info to managing leave requests—all through a secure, intuitive portal."
- **At 1024:** two columns; the H4 is 20px.
- **At ≤809:** stacked; the H4 is 18px; the image boxes are 319px and 400px tall.

### 2.8 FAQ
Screenshots: `*/09-faq.png`.
- **Desktop layout:** two columns.
  - **Left:** H2 "Frequenlty asked questions" (**source typo kept**), left-aligned, 60px, 522px wide. Below it a **light** "Try Hirely →" button: bg `#F9F9F9`, text `#1C2035`, arrow `invert(0.8)`.
  - **Right:** the accordion list, 630px wide at x=730, items 16px apart.
- **Items:**
  - **Closed:** FAQ-box 630×74, bg `#F9F9F9`, radius 20, padding 28px 4px 4px. The question is 16px CD Medium `#1C2035`, inset 34px. The chevron-down `RRBMz1VERnPKRZJqnIiHIAGQ8g.svg` is 24×24 at the right.
  - **Open:** FAQ-open 630×193, bg `#DDFFCD`. Inside it the white **Answer-box** (622×119, radius 16, padding 26px 22px 26px 26px) is inset 4px from the edges. The answer is 16px `#1C2035`. The chevron is still pointing down, at `scale(0.8)` (19×19).
- **Questions:**
  1. "What features are included in the HR management app?" (open by default)
  2. "How do I get started on Zaift?" (sic: "Zaift")
  3. "Is the app suitable for small and medium-sized businesses?"
  4. "Can I integrate this app with other tools we use?"
  5. "How secure is our employee data on this platform?"
- **Answer:** the same text for every item, as observed: "Our app offers employee onboarding, leave management, attendance tracking, payroll integration, performance reviews, and document storage—everything you need to streamline your HR processes."
- **Responsive:** at 1024 and below, a single column (H2 full width, then the button, then the list). The answer box padding is 16px at ≤809.

### 2.9 CTA
Screenshots: `*/10-cta.png`.
- **Panel:** 1280×634, radius 40, padding 130px 15px. Background image `OlyawsjCtkxJ3LBVqnRf2Mcn4JE.png` (5120×2536 grainy gradient, white at the top fading to green at bottom-left and lavender at bottom-right).
- **Content:**
  - "Sign up": 14px `#1C2035`.
  - H1 "Start building a better workflow" (86px; wraps "Start building a better / workflow").
  - Paragraph "Simple payroll, integrated HR tools, and expert support, all in one place." Here it is `#1C2035`, not grey.
  - White "Try Hirely for free" button (157×44). This button has **no arrow icon** but does have the text-roll hover (§4).
- **Responsive:**
  - At 1024: H1 70px; panel 994×447.
  - At ≤809: H1 70px (768) and 40px (390); panel 738×394 and 360×328; padding 40px 15px; radius stays 40.

### 2.10 Footer
Screenshots: `*/12-footer.png`. Padding 20px 0 12px.
- **Desktop:** four groups.
  - **Logo** (x=80). Below it "Email" (`#5F616C`) and the `support@onixtheme.com` link (`mailto:`, `target=_blank`, `#1C2035`).
  - **Pages** column (x=525). Heading "Pages" `#5F616C`, then links in 16px CD Regular `#1C2035`:
    - Features `./features`
    - Company `./company`
    - Article `./blogs`
    - Article Single `./blogs/hiring-made-simple-with-our-new-ai-powered-candidate-matching`
    - Pricing `./pricing`
  - **Utility / Policy** column (x=716):
    - "Utility": 404 `./404`.
    - "Policy": Privacy Policy `./privacy/privacy-policy`; Terms & Conditions `./terms/privacy-policy`.
  - **Newsletter** (x=1062): "Newsletter" (22px CD Bold), then an email input and a button.
    - Input: 190×43, bg `#F9F9F9`, radius 10, padding 12, placeholder "Email", Inter 16px.
    - "Subscribe" button: 104×44, bg `#1C2035`, white text, radius 10, 8px left of the input.
- **Bottom bar:** a 1px `#F9F9F9` line (1280 wide), then a centred 14px line: "© Copyright 2025 | Design & Developed By  Onixtheme - License | Powered By Framer".
  - "Onixtheme" → `https://onixtheme.com`
  - "License" → `https://onixtheme.com/terms-of-service`
  - "Framer" → `https://www.framer.com/?via=onixtheme`
  - All three open with `target=_blank`.
- **At ≤809:**
  - Everything is stacked and left-aligned at x=15: logo, Email.
  - The Pages and Utility/Policy columns sit side by side (second column at x=384 at 768 and x=195 at 390).
  - Then Newsletter, with the input and Subscribe in a row.
  - Then the copyright.

---

## 3. Responsive summary
| Element | ≥1200 | 810–1199 (1024) | ≤809 (768 / 390) |
|---|---|---|---|
| Navbar | Full links + 2 buttons, 84px | **Hamburger**, 75px | Hamburger, 75px |
| H1 / H2 / quote | 86 / 60 / 36 | 70 / 50 / 30 | H1 70 (768) / 40 (390); H2 36 / 32; quote 26 |
| Hero buttons | Row | Row | **Stacked**, centred |
| Hero mockup | 1272×700, rotateX tilt on scroll | 1173×651 | Cropped to 255px tall, radius 10, flat |
| Benefits | Centred heading; 3 cards in a row | Same, 3 columns | Left-aligned heading; cards stacked |
| Key Features | Sticky left column + stacking image cards | Same | One column; single image card visible |
| App cards | 2 columns (414 + 630) | 2 columns | Stacked |
| Extra features | 2 columns | 2 columns | Stacked |
| FAQ | 2 columns (title left, list right) | Stacked | Stacked |
| CTA panel | 1280×634, padding 130 | 994×447 | Padding 40px 15px |
| Footer | 4 groups in a row | Logo + links row, newsletter at x=552 | Stacked; links in 2 columns |
| Section padding | 60 (Benefits 100) | 50 | 40 |

---

## 4. Animations and interactions
Measured values are marked **M**; estimates are marked *E*.

**Default entrance curve (M).**
- Opacity and translateY animate together.
- Measured progress for a 60px rise:

  | Time | Opacity | translateY |
  |---|---|---|
  | 117ms | 0.22 | 46.8px |
  | 316ms | 0.58 | 25.2px |
  | 716ms | 0.88 | 7.3px |
  | 1015ms | 0.95 | 2.9px |
  | 1618ms | 0.993 | 0 |

- The curve rises quickly at first with no overshoot, close to `1 − e^(−t/350ms)`.
- *E* Framer Motion equivalents:
  - `transition={{ type: "spring", stiffness: 50, damping: 20, mass: 1 }}` (overdamped), or
  - `{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }`.
- Each element animates **once**, when it enters the viewport. Elements are **staggered by 100ms**.

| # | Element / trigger | Behaviour | Values |
|---|---|---|---|
| 1 | Navbar on scroll | **No change** (M): stays fixed, solid #FFF, no shadow/blur, never hides | Checked at scrollY 0–3000 and after scrolling up |
| 2 | Hero load sequence (on page load, about 0.5–0.9s after navigation, once hydrated) (M) | Label-box from `opacity 0, translateY(24px)` → Title line 1 from `(45px)` → Title line 2 → Content (paragraph) from `(40px)` | Starts ≈100ms apart (label t0; line 1 +100; line 2 +200; content +300), default curve. Buttons: SSR shows two more `translateY(24px)` items, probably the buttons (*E*: +400ms) |
| 3 | Hero mockup 3D tilt (scroll-linked, M) | `transform: perspective(1200px) rotateX(θ)`; θ is 30° at load and reaches 0° after about 850px of scroll | At vh 730: scrollY 0→28.5°, 150→24.6°, 300→19.2°, 450→13.6°, 600→7.3°, 700→4.4°, 800→0.8°, ≥900→0°. Smooth with a slight lag (spring-smoothed `useScroll`/`useTransform`). *E*: map the mockup's progress from "top at viewport bottom" to "top at about 15% of the viewport" onto 30°→0°, with a spring |
| 4 | Section entrance: Benefits (M) | Eyebrow, H2 line 1, H2 line 2, paragraph, button: `translateY(60px)`, opacity 0→1. Cards: `translateY(80px)` | t10 (time to reach 10% opacity): eyebrow 81ms, H2 183ms, paragraph 282ms, button 383ms. Cards 81 / 282 / 383ms |
| 5 | Section entrance: Key Features (M from SSR) | Four heading items `translateY(60px)`, staggered like Benefits | — |
| 6 | Author entrance (M) | Quote sign and logo row `scale(0.5)` → 1, opacity 0→1 | Default curve |
| 7 | **Quote character reveal** (scroll-linked, reversible, M) | 77 character spans, opacity 0.2 → 1, revealed left to right as you scroll | At vh 730: 0 characters full when the section top is at 600px; 24 at 450px; 64 at 300px; 76 at 150px; all 77 at 0. Scrolling back up resets them to 0.2. A smoothing lag of about 100–300ms is visible (*E*) |
| 8 | App entrance (M) | Paragraph and button `translateY(60px)`; App-card and App-card-alt `translateY(100px)`; card images `translateY(60px)`; card text blocks ("Info") `translateY(90px)`; white button `translateY(40px)` | Staggered 100ms; the cards start together with the paragraph |
| 9 | Brand line (M) | Text `translateY(60px)`, then the marquee `translateY(10px)` +200ms | — |
| 10 | **Logo marquee** (M) | Continuous left scroll, linear, infinite, edge fade mask | **≈70px/s** (−140px in 2.0s). One loop is ≈ 893px (5 logos + 5 gaps of 105px) ≈ 12.8s per cycle (*E* from the widths). Pause on hover: not observed/tested |
| 11 | Extra features entrance (M) | Image boxes `translateY(80px)`; heading items `translateY(50px)`; badge, title and content in the cards: opacity 0 (fade-in only, `transform: none`) | Image boxes reach 50% opacity at 150ms and 90% at 450ms, faster than the default curve |
| 12 | **Integrations orbit** (M) | Ring (390px) rotates **clockwise**, linear, infinite; each tile counter-rotates to stay upright | ≈ 24°/s, so **≈15s per revolution** (18.8° → 42.7° → 67.2° at 1s intervals) |
| 13 | FAQ entrance (M) | H2 `translateY(60px)`; button `(60px)` +200ms; list `translateY(100px)` | Default curve |
| 14 | CTA entrance (M) | "Sign up" `(50px)`, then H1 `(70px)` +200ms, paragraph `(50px)` +400ms, button `(50px)` +600ms | Stagger here is ≈200ms |
| 15 | **Key Features sticky scroll** (M) | Left column sticky at top 120. Image cards are sticky at top 120 and stack on top of each other. The active item switches when the next card approaches | Switch: item heights 152↔61 and Bg opacity 1↔0 crossfade, about 350ms, ease-out (from frames). At 1536×730 the switch to item 2 happens at section scroll offset ≈720px. Scrolling back reverses it |
| 16 | **FAQ accordion** (M) | Click a closed item: it opens and the previously open item closes (**one open at a time**). Clicking the open item does **not** close it. Height animates 74→193 while bg crossfades `#F9F9F9`→`#DDFFCD` | ≈330ms, with a tiny overshoot (194→193, 73→74), so a spring (*E*: `{type:"spring", stiffness: 400, damping: 40}` or `0.35s ease-out`). The chevron does not rotate; it scales 1→0.8 on the open item |
| 17 | **Button hover: dark "Try Hirely →"** (M) | bg `#1C2035`→`#A4FF79`; text white→`#1C2035`. The label rolls up: two stacked copies both move −23px, so the second copy replaces the first. The arrow exits up-right and a second arrow enters from bottom-left (both move +18px, −18px) | **≈400ms ease-in-out** (start 0ms, about halfway at 200ms, finished at about 400ms). Reverses on mouse leave |
| 18 | Button hover: light `#F9F9F9` "Try Hirely →" (FAQ) and white "Try Hirely →" (App card, CTA) (M) | bg → `#1C2035`, text → white, same roll and arrow motion | Same ≈400ms |
| 19 | Button hover: hero "Try Hirely for free" (green) and "Book a demo" (white) (M) | bg → `#1C2035`, text → white. **No text roll** | ≈400ms (*E*, same pattern) |
| 20 | Button hover: nav Pricing and Contact (M) | bg → `#A4FF79`; Contact text white → `#1C2035` | — |
| 21 | Nav text links, footer links, Benefit cards, App cards, Extra-features cards, FAQ rows, Subscribe | **No hover change** found in the computed-style diff (M). See Could not verify | — |
| 22 | Nav dropdowns (Home, Pages) (M) | Open on **click**; opacity 0→1 in ≈180ms, ease-out; chevron flips | — |
| 23 | **Mobile menu** (≤1199) (M, headless) | Tap the hamburger: the navbar grows from 75px to 355px with a height animation (ease-in-out). The menu panel bg is `#E7E8EF`, padding 24px 16px. It lists Home ▾, Pages ▾, Features, Company, Resources (16px, about 37px apart), then the **Pricing** and **Contact** buttons in a row (both `#F9F9F9` in this state). The hamburger icon crossfades to the X | ≈ **400ms** (inner height at 50ms→76px, 155ms→125px, 255ms→239px, 355ms→333px, 455ms→355px). The icon crossfade runs over the same 400ms. Tapping X closes it back to 75px. No page overlay or scroll lock was observed (the menu pushes over the content) |
| 24 | Template badges | "Made in Framer" badge appears from `translateY(10px)`, opacity 0.001 | Framer chrome; omit |

---

## 5. Assets
Downloaded into `reference/assets/`. Source prefix: `https://framerusercontent.com/images/` for images and `https://framerusercontent.com/assets/` for fonts. Some `.webp` names actually contain JPEG data; the extensions were left as served.

### Fonts
| Local file | Source |
|---|---|
| fonts/CreatoDisplay-Medium.woff2 | assets/ATauLcvFKpYgrXGmbBvoKadQKQ.woff2 |
| fonts/CreatoDisplay-Bold.woff2 | assets/9mmVkL9ctyPMWKsQqxuzyQSkc.woff2 |
| fonts/CreatoDisplay-Regular.woff2 | assets/BjVITzJzSoiWMhXQ1BhubPVXwm8.woff2 |
| fonts/Inter-500-latin.woff2 | assets/UjlFhCnUjxhNfep4oYBPqnEssyo.woff2 (latin range U+0000-00FF…) |
| fonts/Inter-500-latin-alt.woff2 | assets/d3tHnaQIAeqiE5hGcRw4mmgWYU.woff2 |
| fonts/Inter-400-latin.woff2 | assets/GrgcKwrN6d3Uz8EwcLHZxwEfC4.woff2 |
| fonts/Inter-400-latin-alt.woff2 | assets/vQyevYAyHtARFwPqUzQGpnDs.woff2 |

### Images (`assets/images/<same filename as source>`)
| File | Size | Used for |
|---|---|---|
| 9mqX3gNRXdFSTIW2V1aLHXWaGI.svg | 3KB | Logo (navbar and footer), 92×27 |
| Pbi2TUBPn21Mwzrrn8x7wwK5jX8.svg | <1KB | Nav dropdown chevron, 14×14 |
| WlmU8sm3MhU5F8rTJ5KFMfv3R0.svg | 1KB | Hamburger icon, 26×26 |
| LgurPxHZIHzm4PLVPMN3ScdZlM.svg | <1KB | Close (X) icon, 17×18 |
| e04d4WPQCY488uJ2B4J0CSuII.webp | 43KB | Hero bg, desktop/tablet |
| FplIXr2fplw92OJ50TSl4G9J0zk.webp | 39KB | Hero bg, phone (≤809) |
| 3G1rfzUNYT3vWyVXOhlq5p5r8.webp | 204KB | Hero dashboard mockup (4244×3144) |
| NMC9ISmEMh6Hub1PqL29rgx56E.svg | <1KB | Button arrow →, 18×18 |
| 6dM3NzpNkDvcxj6z1JBBxPmsnE.svg | <1KB | Benefits icon: Fully Integrated |
| ypVEKHi71qsKSMz0eemskTuMA.svg | 1KB | Benefits icon: Expert Support |
| D1jYJ1uqslk6zVwUc83UisNN0Pk.svg | <1KB | Benefits icon: Time-Saving |
| gwIEOFO3LCxBK9cLQ3qUjAZdHQ.webp | 104KB | Key Features card 1 (calendar) |
| 5p1ZOSUPjUUsyivEDdnxgXYJzA.webp | 25KB | Key Features card 2 (website design) |
| vIngO9xI04yxuo8sndjCMzB0.webp | 17KB | Key Features card 3 (profile) |
| Lwm1GJdEAMHmmBnJTpu5TxQRerc.webp | 18KB | Author bg |
| vbtfcAzvfZZsJREtLWRxqSNeNpY.svg | 1KB | Quote mark, 55×42 |
| JrOUAUQNW3Tnxjlxrkf5xkNeAI.svg | 3KB | "attracts" logo in the testimonial |
| O5jt3MDTqarMcEocltkL6IZ6Fc.webp | 44KB | App card: Tim David payment card |
| IVPglFa7KALqHqHYbT9WEKdu0Os.webp | 59KB | App card alt: dashboard crop |
| 7GuYx9u87JKU35UNCORUssb4bA.svg | 3KB | Marquee logo: attracts |
| FaCvCSGkDn6eeLG0tUhm5jUtg.svg | 1KB | Marquee logo: exon |
| oSMbogYgqGUIClQGWtNEFfgpH4s.svg | 1KB | Marquee logo: elio |
| fpEO9a4BZhTmSLMV0rLrTQD67zA.svg | 1KB | Marquee logo: relax. |
| xhRYYml0LEXRNkuBmtaiHXCM.svg | 1KB | Marquee logo: olab |
| nY2fm4gyM4iz99RhcdYKVueoMo.webp | 10KB | Extra features: notification card |
| ee7W7pKYMRf5ukrjvy0QTlk.svg | 2KB | Extra features: centre app icon |
| QkCBqWAj6PObEZkcFbzoVX053JU.svg | <1KB | Orbit tile (76) |
| vGUov3DkMVf4vCUp8MOhXsPMJW4.svg | <1KB | Orbit tile (76) |
| lJl7HaBY7F90EzEB9uPFgl8UnE.svg | 1KB | Orbit tile: olab (70) |
| bvJMKavEtcrLaPaPRX8JyMd640o.svg | 1KB | Orbit tile: elio (70) |
| RRBMz1VERnPKRZJqnIiHIAGQ8g.svg | <1KB | FAQ chevron |
| OlyawsjCtkxJ3LBVqnRf2Mcn4JE.png | 997KB | CTA panel bg (5120×2536). Compress for the build |
| oUpjIaL4S9qqCFq0St8dstOtds.jpg | 185KB | Not rendered on the homepage (2400×1260; probably the OG/social image) |
| PSeVgTScNGt8i84txF9utcl77M.svg | 2KB | Not rendered on the homepage (probably the favicon) |

The full URL list is in `reference/raw/image-urls.txt`.

**Font licence note:** Creato Display is a third-party typeface served by the template. Reusing the template's woff2 files for an assessment clone is a licensing question for you to decide.

---

## 6. Could not verify
1. **Hover on plain text links** (nav Features/Company/Resources, footer links, Subscribe): the computed-style diff found no change. A subtle effect (for example an opacity change on a nested span) may have been missed.
2. **Hero buttons' entrance timing:** the headless recorder did not capture the button-wrapper children. The +400ms stagger and 24px rise are an *estimate* from the SSR styles.
3. **Hero tilt at 1024 (tablet):** measured only at 1536px desktop. The phone layout shows no tilt in the screenshots.
4. **Hero translucent rectangle behind the heading:** assumed to be part of the background image; no separate DOM element was confirmed.
5. **Key Features on phone (≤809):** the screenshots show only the calendar image card, although all three images are in the DOM. Whether they swap or stack on scroll at phone width was not tested.
6. **Key Features switch trigger:** measured only at a 1536×730 viewport. The exact trigger rule (which element, which threshold) is inferred.
7. **Mobile menu Home/Pages sub-dropdowns:** tapping "Pages" inside the mobile menu did not visibly expand anything in the headless run, so their behaviour is unverified.
8. **Mobile menu closing animation, scroll lock and outside-click close:** only open → close-by-X was checked (it returns to 75px); the timing of the close was not recorded.
9. **Marquee pause on hover and direction at phone width:** not tested.
10. **Exact spring parameters:** all spring and ease values in §4 marked *E* are curve fits to sampled frames, not values read from the Framer config. Framer's appear-animation config is bundled in JS, not in the HTML.
11. **Testimonial divider line** between the logo and the name: its exact width, colour and height were not extracted.
12. **Pixel-level gaps between some elements** (nav link gap, hero button gap, phone hero button gap) were derived from element x/y positions and are *estimates* (±2px).
13. **Browser window resizing:** the Claude-in-Chrome window could not be resized (the viewport stayed 1536px). All 1440/1024/768/390 screenshots and mobile measurements therefore come from headless Chrome with device emulation, not the user's visible browser.

---

## Build notes

### Stage 1.1 (structure)
- Stack: Vite 5 + React 18 + TS + Tailwind 3 + Framer Motion 11 (installed, not used yet). Run with `npm run dev` (http://localhost:5173/).
- Tokens live in `tailwind.config.js` (colours, radii, shadows, screens `sm` 640 / `md` 810 / `lg` 1200) and `src/index.css` (`@font-face`, `--font-sans` / `--font-quote` for swapping the font, `.h1` / `.h2` type scale).
- Assets are in `public/images` and `public/fonts` (same file names as the source).
- The **sm = 640px** breakpoint is a guess at where the in-phone variant switches: the reference has H1 70px at 768 and 40px at 390 (§1.2), and 640 is one of the component breakpoints listed in §1.4.
- Hero mockup: the layout box is 1064×786 at desktop and full width at tablet. Both are derived from the projected 1272×700 / 1173×651 bounding boxes with `perspective(1200px) rotateX(30deg)`, and the section heights match (1546 vs 1544 at 1440, 1415 vs 1413 at 1024). The 30° tilt is static for now (`.hero-tilt`) and becomes scroll-linked in Stage 1.2.
- Orbit tiles: at rotation 0 the tiles sit on the corners of a square, ±105px from the centre (confirmed from the 390 dump; the desktop dump matches that layout rotated by about 125°).
- Key Features on phone shows a single image card, the one for the active item.
- Stage 1.2 hooks: `<Reveal>` (`src/ui/Reveal.tsx`) is a pass-through with `y` / `scale` / `delay` props already set per element; `Button` renders the doubled label and arrow for the hover roll; the quote characters are `.q-char` spans; the marquee uses `.marquee-track`, the orbit `.orbit-ring` / `.orbit-tile`; KeyFeatures has an `active` state.
- Screenshots: `node scripts/shoot.mjs` → `reference/build-1.1/{1440,1024,768,390}/` (full page plus per-section shots; the per-section shots show the fixed navbar over each section's top, which is an artifact of capturing elements).
- Section heights compared with the reference after the fix pass: all within ±5px at every width (doc height 9935/9486/8473/7894 vs 9936/9494/8482/7902).
- Not yet done (Stage 1.3): compress the CTA background PNG (997KB).

### Stage 1.1 fixes (from reference/raw/index.html)
- **Heading breakpoints (replaces the 640px guess).** H1 preset `1lz2s11` (hero H1 and CTA heading): 86px ≥1200; **70px, ls −2.58px at 768–1199**; **50px, ls 0 at 568–767**; **40px, ls 0 at ≤567**. H2 preset `11696pg`: 60 ≥1200; 50px, ls −1.8px at 769–1199; **36px at exactly 768**; 32px at ≤767. Written as `min-[568px]` / `min-[768px]` / `min-[769px]` in `.h1` / `.h2`; the Tailwind `sm` screen was removed. (H4 `crrhs4`: 18px at ≤809 for both 640 splits, already correct.)
- **Tim David card image:** no `box-shadow: 0 0 0 1px` ring anywhere in the raw HTML. The image wrapper has an inline Framer border instead: `--border-*-width:1px; --border-style:solid; --border-color:#E2E4E9` (token `84dfaec7`), radius 16, drawn over the image. Added as an `::after` overlay.
- Footer copyright double space ignored as instructed.

### Stage 1.2 (motion)
Checks: `node scripts/shoot.mjs motion` (reference left vs build right at 1440×900, plus button hover frames) → `reference/build-1.2/motion/`; `node scripts/shoot.mjs full` → `reference/build-1.2/{1440,1024,768,390}/`. Also `scripts/measure-ref.mjs` (tilt samples) and `scripts/measure-scroll.mjs` (quote / Key Features samples).

- **Entrance (`<Reveal>`):** opacity 0→1 with translateY(y)→0 (or scale 0.5→1 for the Author quote sign and logo row), 1.2s `cubic-bezier(0.16,1,0.3,1)`, once per element, per-element delays as already set (100ms stagger; CTA 200ms). Hero plays on load (it is in view at mount). Safety: reduced motion or no IntersectionObserver → rendered in final state; a shared, debounced scroll check also reveals anything whose top is above the viewport bottom (verified with IntersectionObserver deleted: nothing stays hidden). The app is client-rendered, so with JS fully off the page is blank (no SSR); not changed.
- **Hero tilt — measured, corrects §4 row 3.** Raw HTML: `transform: perspective(1200px) rotateX(30deg)` inline on the Image-box (perspective is inside the transform, origin default 50% 50%). Sampled on the live site: θ is **exactly linear from 30° at scrollY 0 to 0° when the hero's bottom reaches the viewport bottom** (range 1544 − vh at 1440: 643px at vh 900, 813px at vh 730; 1413 − vh at 1024). That is `useScroll({ target: hero, offset: ["start start","end end"] })` → 30→0. The "~850px" in §4 was the vh-730 case. **No tilt at ≤809** (reference phone: `perspective(1200px)` only). The 30° looked steeper only because of where it sits; side-by-side frames at 0/300/600/850 match (build 30.0/16.1/2.1/0.0 vs ref 30.0/16.0/2.0/0.0). A light spring (stiffness 400, damping 60) smooths it.
- **Testimonial:** each character flips 0.2→1 with a 200ms fade; the count follows d = viewport height − section top through measured points (d 150→5, 300→25, 450→61, 600→77; same at 1440/1024/390). Reverses on scroll up. The reference varies ±5 characters between runs (its own lag).
- **Key Features — corrects §2.3/§4 row 15.** On the reference the image cards do **not** scroll-stack: the whole two-column container is sticky at top 120 and the cards are absolutely positioned; on each switch the next card slides up with a transform. Card translateY per active item: [0, 750, 1500] → [0, 0, 601] → [0, 0, 0] (same at 1440 and 1024). Switches happen when section offsets **1080 / 1478 (desktop), 1044 / 1434 (tablet)** cross the viewport centre (consistent at vh 900 and 730). Built the same way: items are absolutely positioned and moved with translateY (350ms ease-out), Bg layer and description crossfade, cards slide in 800ms `cubic-bezier(0.16,1,0.3,1)` (fit to the reference: ~88–92% done at 400ms). Active heights 152 / 144 / 152; description widths 486 / 400 / 400 (only item 1 is 486, corrects §2.3). Phone: a single static card, as on the reference (it scrolls with the page, not sticky).
- **Marquee:** CSS `translateX(-893px)` in 12.757s linear infinite (= 70px/s; one set = 5 logos 368px + 5×105px gaps), existing edge mask.
- **Orbit:** ring `rotate(360deg)` in 15s linear infinite clockwise; each tile runs the same animation reversed so it stays upright.
- **Buttons:** 400ms ease-in-out. Hover background is an overlay fading in; the roll moves both label copies −100% (second copy carries the hover text colour); arrows move (+18px, −18px). Hero buttons crossfade their label (no roll). Nav Pricing/Contact: overlay → #A4FF79, Contact label crossfades to ink. Only opacity/transform animate. Verified with a frame frozen at 200ms (`button-1-mid-hover.png`, `button-hero-1-mid-hover.png`).
- **FAQ:** grid rows 0fr↔1fr, 330ms `cubic-bezier(0.33,1,0.68,1)` (measured 74→193 settling at ~330ms); open background crossfades as an overlay; chevron scale 1→0.8 over 330ms. No overshoot (the reference has a 1px one).
- **Menus:** Home/Pages dropdowns fade 180ms ease-out (AnimatePresence, also on close). Mobile menu: grid rows 0fr↔1fr, 400ms ease-in-out; header measured 75→354px (reference 355, 1px short from the Stage 1.1 panel layout); hamburger/X crossfade 400ms; closed panel is `inert`.
- **Reduced motion:** Reveal renders static, tilt = none (flat), quote fully revealed, marquee/orbit stopped, all CSS transitions 0s. Verified in headless Chrome with `prefers-reduced-motion: reduce`.
- **Heights unchanged:** 9935 / 9486 / 8473 / 7894 at 1440 / 1024 / 768 / 390 (same as Stage 1.1; reference 9936 / 9494 / 8482 / 7902).
- **Capture notes:** puppeteer's full-page capture briefly sets the viewport to 1×1 (phone layout) and then to the document height, which re-runs scroll-driven state. `shoot.mjs full` therefore pins `innerHeight` to 900 and disables transitions just before the capture, so full-page shots show the scroll-0 state like the reference shots. Background tabs don't repaint, so the motion capture brings each tab to front before scrolling.
- **Not verified:** tablet active-item heights (assumed equal to desktop); tablet/phone quote curve uses the same points (checked at 1024 and 390, within ~10 characters at d 450); entrance delays of the hero buttons (still the +400ms estimate); Key Features sub-transition easing beyond the 400ms sample; marquee pause on hover (not added).

### Stage 1.3 (responsive polish and production readiness)
Checks: `node scripts/shoot.mjs widths [out] [widths]` (reference vs build full pages, doc heights, horizontal overflow, and every heading/paragraph/link whose line count differs, matched by text) → `reference/build-1.3/widths/`; `node scripts/shoot.mjs full reference/build-1.3` for the four main widths.

- **Widths 360/390/414/768/809/810/1024/1199/1200/1280/1440/1920:** heights within 10px of the reference everywhere (e.g. 9935/9486/8473/7894 vs 9936/9494/8482/7902), no line-count differences, no horizontal scroll. 1920 matches (content stays at the 1310 container; backgrounds full width, as on the reference).
- **Fixed, all measured on the reference:**
  - 810–~830: horizontal scroll. The Extra-features cards had `min-width:auto` (orbit 387px, notification box 273+140px). Cards are `min-w-0`; the notification image scales down (`max-w-full`, box height = image + padding, so 367px at 810 like the reference instead of a fixed 399).
  - Phone FAQ (≤809): heading block max 450px (two lines at 809) and the list max 630px (answer three lines at 809).
  - App cards on tablet: max 1064px, centred (was desktop-only); Tim David image is a 427:460 box (460px at 1024, 497 at 1199); alt card min-height 554px on tablet (its image sits at −20/574px).
  - Key Features, tablet and desktop: columns are `calc(50% − 30px)` on desktop (left max 604) → 555px each at 1200; images are a 415:441 box as wide as the card allows (max 429px on tablet); the first card is max(589, left-column height) on tablet (644 at 810), 621 on desktop; the right column is 2500 + that height (3089/3121 before). Item text has no right padding (reference description width = item − 24, capped at 486/400).
- **Links:** other template pages (Home V2, Company, Article, Article Single, Pricing, Contact, 404, Privacy, Terms, Resources) → `#`; Features/Feature → `#features` (Key Features, with scroll-margin for the fixed navbar); logo/Home V1 → `/`. All "Try Hirely"/CTA buttons → `#`. Texts unchanged. Mobile menu closes on link click; desktop dropdowns close on link click and Escape.
- **Images:** CTA background 5120px PNG (1 MB) → `cta-bg-{800,1280,2560}.webp` (4/11/54 KB) with srcset; hero mockup 4244px WebP (208 KB) → `hero-mock-{800,1280,2546}.webp` (35/68/159 KB); 560w variants for the first Key Features image and the Tim David card. Made with `scripts/optimize-images.mjs` (Chrome canvas encoder). Originals removed from `public/` (re-download from the §5 source prefix + file name). All below-the-fold images are `loading="lazy"` with width/height (plus `h-auto` where an aspect-ratio box sizes them).
- **Loading:** Creato Display Medium preloaded; hero backgrounds preloaded per breakpoint with `fetchpriority=high` (the phone background is the mobile LCP); CSS inlined into index.html at build (small plugin in `vite.config.ts`); framer-motion via `LazyMotion` + `m` (`domAnimation`) → JS 301 → 259 KB (96 → 84 KB gzip). Build: index.html 27.6 KB (6.6 KB gz, incl. CSS), one JS chunk, `dist` 1.5 MB including images and fonts.
- **Head:** title, description, Open Graph and Twitter tags copied from the reference; OG image is `public/og-image.jpg` (the reference's 2400×1260 image). `og:image` / `og:url` point at https://hirely-clone-opal.vercel.app/. favicon.svg is the reference favicon. `lang="en"`. `robots.txt` added.
- **A11y:** `:focus-visible` outline 2px ink on everything (mouse clicks unchanged; the newsletter input's `outline:none` removed); nav Home/Pages, mobile submenus and hamburger have `aria-expanded` + `aria-controls`; FAQ buttons have `aria-expanded`/`aria-controls`, answers are labelled regions; headings in order (Key Features items h5 → h3, Extra-features card titles h4 → h3, same classes so same look).
- **Console:** none in dev or preview at 1440/390. `html { position: relative }` silences framer-motion's dev-only useScroll warning. With prefers-reduced-motion, framer-motion still prints its dev-only "You have Reduced Motion enabled" notice (not in production).
- **Lighthouse 12 (preview, headless), before (Stage 1.2) → after:** mobile Perf 79 → 91, A11y 98 → 100, BP 100 → 100, SEO 75 → 100; desktop Perf 99 → 100, A11y 98 → 100, BP 100, SEO 75 → 100. Mobile LCP 5.2 s → 3.4 s; what's left is render delay from client-side rendering (no prerender). CLS 0.
- **Vercel:** no `vercel.json` needed (single page, in-page links only). Framework preset Vite: build `npm run build`, output `dist`, root directory `hirely-clone`.
- **Not verified:** real-device Safari/Firefox; Lighthouse against the deployed URL (pending deploy).
