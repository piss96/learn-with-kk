# KK Studio

**Free & Open-Source Cloud AI Workspace — Home · Lesson · Fun · Homework · Office**

KK Studio is a free, open-source web application powered by **remote serverless cloud GPUs** — zero local model downloads, smooth across every PC and phone browser.

## Cloud AI Architecture

1. **Primary Model — Qwen 3.8 27B (`@cf/qwen/qwen3.8-27b`) on Cloudflare Workers AI**
   - Served via [`functions/api/ai.js`](./functions/api/ai.js) and automatically bound through [`wrangler.toml`](./wrangler.toml).
   - 27B dense multimodal reasoning model with native **Vision** (homework photos), **262K context**, and strong **Vietnamese & English** capability.
2. **Automatic Edge Fallback — Google Gemma 4 26B A4B (`@cf/google/gemma-4-26b-a4b-it`)**
   - Seamless same-edge failover inside `/api/ai` if Qwen 3.8 27B is ever busy or unavailable.
3. **Automatic Serverless Cloud Backup — Puter Cloud (`google/gemini-3.8-flash`)**
   - Zero-key fallback for non-Cloudflare hosting or if Cloudflare's free daily Neuron allowance is reached.

## Login, Language & Sections (`Home · Lesson · Fun · Homework · Office`)

- **Liquid-Glass Login Page**: First-time visitors land on a dedicated Sign In / Sign Up screen with live particles and instant language/theme controls; logging out returns cleanly to the login screen.
- **Vietnamese Default + Instant Switcher**: Defaults to **Vietnamese (`VI`)** with a compact `VI | EN` toggle in the top-right corner directly to the left of the Light/Dark switch on every screen.
- **Home**: Overview of all features, 3-step guide, mission, data transparency notice, and team credits.
- **Lesson**: Ask about any topic or subject (English or Vietnamese) and receive three structured cards: **Answer & Core Explanation**, **How to Do It**, and **What to Do to Improve** — with a 1-click button to practice that topic in Fun.
- **Fun**: Type any subject or topic you want to learn and play randomized AI-generated games: **Jigsaw Puzzle** (custom generated 3×3 / 4×4 visual topic poster), **ABCD Quiz**, **Memory Match**, **True / False Blitz**, and **Word Scramble**.
- **Homework**: Describe a problem or upload a homework picture to get a clear **Answer** box plus a dedicated **Why & How** box right underneath.
- **Office**: Generate `.pptx`, `.docx`, or `.xlsx` files from English/Vietnamese prompts, upload your own files, edit with AI (15 free AI generations + 15 free AI edits per day) or unlimited manual edits in clean PowerPoint / Word / Excel visual GUIs, and export back anytime.

## Team

- **Huỳnh Khang** | Creator
- **Duy Khang** | Contributor
- **Mỹ Hạnh** | Tester
- **Nhật Hoàng** | Tester

## License

MIT License — see [LICENSE](./LICENSE).
