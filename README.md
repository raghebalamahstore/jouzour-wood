# Jouzour Wood | جذور للأخشاب

The website of Jouzour Wood in Aadloun, Lebanon. Arabic at `/`, English at `/en`. The admin page has a secret address that the shop chooses.
People order on WhatsApp. There are no customer accounts, no card payment and no delivery.

## Put it online (Cloudflare, free)

1. Upload these files to the GitHub repository, on the branch `main`.
2. In Cloudflare: **Workers & Pages**, then **Create**, then **Import a repository**. Choose the repository.
   - Build command: leave it empty
   - Deploy command: `npx wrangler deploy`
   - Project name: `jouzour-wood`. If you use another name, change `name` in `wrangler.jsonc` too
3. Open the project, then **Settings**, **Variables and Secrets**, **Add**. Add two of the type **Secret**:
   - `ADMIN_PASSWORD`: a password of 12 characters or more
   - `ADMIN_ADDRESS`: the secret end of the admin address, 8 characters or more. Only English letters, digits and `-`,
     and not a word that people can guess. Without it there is no admin page at all

   Never write them in the code or on GitHub.

4. Open the website with your secret address at the end, like `https://the-website/your-secret-address`, and sign in.

Cloudflare makes the database by itself at the first deploy. The first visit fills it with the 36 starting pieces.
Every push to `main` updates the website. The pieces on the admin page stay as they are.

## The admin page

- Three buttons for each piece: **Available**, **Sold**, **Unavailable**. Only available pieces can be ordered.
- **Categories**: rename, add, move up or down, and delete empty ones. A category can be its own section or sit below
  another one. Customers do not see an empty category.
- Add, edit and delete pieces. Photos from a phone are made smaller before they are sent.
- Only boards (ألواح تقطيع) have sizes: small 39 × 22 cm and large 45 × 26 cm, each with its own price.
- **Shop info**: the phone and WhatsApp number, Instagram, opening hours, the headline of the home page, and a notice
  above every page, like "closed this week".
- A piece can have up to 6 photos. The first one is shown in the lists.
- A sold piece gets a button "I want one like it". Turn it off in **Shop info**.
- Leave the price empty and people are told to ask on WhatsApp.
- After 5 wrong passwords, that visitor waits 15 minutes.
- Did somebody learn the address? Set a new `ADMIN_ADDRESS` in Cloudflare.
- Forgot the password? Set a new `ADMIN_PASSWORD` in Cloudflare. That also signs everyone out.

## Still to check with the shop

- [ ] Prices of all pieces. The boards are $28 (39 × 22) and $38 (45 × 26)
- [ ] Do the photos show the real pieces? `half-log-lamp` and `heart-candle` carry a "Meta AI" mark
- [ ] Rackets: real photos and text. Now there is only a sketch
- [ ] Which clocks, knife holders and decor can be made again?
- [ ] The Arabic and English texts

## Where things are

| Change                                              | File                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| Name, place, map, board sizes                       | `shared/shop.ts`                                                   |
| Texts of the website                                | `src/text.ts`                                                      |
| Titles for Google and WhatsApp                      | `shared/titles.ts`                                                 |
| Pieces and categories of the first day              | `shared/starter.ts`, `public/photos`                               |
| Themes (white, wood, night), and which one is first | `shared/theme.ts`, `src/style.css`                                 |
| Logo                                                | `public/logo.webp`, `public/logo-small.webp`, `public/favicon.png` |
| Colors and fonts                                    | `src/style.css`                                                    |
| The opening, with the lamp that lights up           | `src/Hero.tsx`, `src/Rings.tsx`, `public/cut`                      |
| Pictures without a background                       | `src/cuts.ts`, `public/cut`                                        |
| The 3D lamp                                         | `src/lampScene.ts`, `src/Lamp.tsx`                                 |
| Server: pages, admin sign-in, storage               | `worker/`                                                          |

## On your own computer

Needs Node.js 22 or newer.

```bash
npm install
```

Make a file `.dev.vars` with the line `ADMIN_PASSWORD="a password for testing"`,
and a second line, `ADMIN_ADDRESS="an-address-for-testing"`. It is never uploaded.

```bash
npm run dev
```

```bash
npm test
```

The fonts are El Messiri and Rubik (both SIL Open Font License).
