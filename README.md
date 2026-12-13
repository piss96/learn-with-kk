# KK Studio

**Free & Open-Source Cloud AI Office & Homework Workspace**

KK Studio is a free, open-source web application powered by **remote serverless cloud GPUs** — zero local model downloads, zero heavy RAM/GPU requirements on user devices, and fast responses on any PC or phone browser.

## Cloud AI Architecture

1. **Primary Engine — Cloudflare Workers AI (`@cf/google/gemma-4-26b-a4b-it`)**
   - Served through the built-in Cloudflare Pages Function at [`functions/api/ai.js`](./functions/api/ai.js) and bound automatically via [`wrangler.toml`](./wrangler.toml).
   - **Google Gemma 4 26B A4B** (26B MoE, 4B active parameters) handles **both text and homework images (multimodal vision)** in **English and Vietnamese** in ~2–4 seconds on Cloudflare's global edge GPU network.
   - Runs on Cloudflare's **Free Workers AI tier** (10,000 free Neurons/day, zero credit card, zero exposed API keys).
2. **Automatic Cloud Fallback — Puter Serverless AI (`google/gemini-3.8-flash`)**
   - If the app is hosted outside Cloudflare Pages or the free daily Cloudflare pool is temporarily reached, the client automatically falls back to **Puter Cloud** (`https://js.puter.com/v2/`) with `google/gemini-3.8-flash` (vision + text, zero API key required).
3. **Optional Server-Side Backup**
   - Setting an optional `GEMINI_API_KEY` environment variable in Cloudflare Pages adds an additional server-side fallback in `/api/ai`.

## Key Features

- **Office Studio (`.pptx`, `.docx`, `.xlsx`)**
  - Generate PowerPoint decks, Word documents, or Excel spreadsheets from prompts in **English or Vietnamese**.
  - Upload existing `.pptx`, `.docx`, or `.xlsx`/`.csv` files to edit with AI or inside clean dedicated visual GUIs:
    - **PowerPoint GUI**: Slide rail, 16:9 editable slide canvas, themes, add/duplicate/reorder/delete slides (no bloated animations).
    - **Word GUI**: Formatting ribbon (H1/H2/P, bold/italic/underline, lists, alignment, undo/redo) + editable paper page.
    - **Excel GUI**: Formula bar (`fx`), editable cell grid, live `=SUM`/`=AVERAGE`/`=MIN`/`=MAX`/`=COUNT` & arithmetic evaluation, and row/column controls.
  - Export directly back to `.pptx`, `.docx`, or `.xlsx`.
  - **15 free AI generations/day** and **15 free AI edits/day** per account (manual GUI editing & exports are unlimited).

- **Homework Solver (Text + Picture)**
  - Describe homework or upload a photo from desktop or phone camera.
  - Structured two-box layout: **Answer** box at the top and **Why & How** step-by-step explanation box directly below.

- **Projects, Accounts & Liquid Glass Design**
  - Accounts, projects, daily quotas, and transparent prompt logs synced to Firebase Realtime Database (`https://learn-with-kk-default-rtdb.asia-southeast1.firebasedatabase.app/`).
  - Left history sidebar with project switching and right-side `X` delete buttons.
  - Light & Dark modes with live upward-drifting particles (white in dark mode, black in light mode).

## Development & Deployment

```bash
npm install
npm run dev
npm run lint
npm run build
```

[`wrangler.toml`](./wrangler.toml) sets `pages_build_output_dir = "./dist"` and binds Cloudflare Workers AI (`[ai] binding = "AI"`) for `/functions/api/ai.js`.

## Team

- **Huỳnh Khang** | Creator
- **Duy Khang** | Contributor
- **Mỹ Hạnh** | Tester
- **Nhật Hoàng** | Tester

## License

MIT License — see [LICENSE](./LICENSE).
