# KK Studio

**Free & Open-Source Cloud AI Workspace — Home · Lesson · Fun · Homework · Office & Poster Studio**

KK Studio is a free, open-source web application powered by **remote serverless cloud GPUs** — zero local model downloads, automatic English/Vietnamese prompt detection, hardened full-stack security, and Canva-inspired PowerPoint, Poster, Word & Excel visual editors across desktop and mobile browsers.

## Stronger Smart Cloud AI Architecture

1. **Frontier Multimodal Flagships (Workers Paid / AI Gateway credits, with zero-delay Free-tier bypass)**:
   - **DeepSeek V4.1 Flash 552B** (`@cf/deepseek-ai/deepseek-v4.1-flash-1214`, 1M context, native Vision + Reasoning)
   - **Inkling 2 Small 594B** (`@cf/thinkingmachines/inkling-2-small`, 1M context, native Vision + Reasoning)
2. **Strongest Free-Tier Cloudflare Workers AI Flagships**:
   - **OpenAI GPT-OSS 120B** (`@cf/openai/gpt-oss-120b`, medium/high reasoning effort) for Office, PowerPoint, Poster & Lesson generation
   - **Qwen 3.8 27B** (`@cf/qwen/qwen3.8-27b`, native Vision + 262K context) for Homework Vision & complex reasoning
   - **Gemma 4 26B A4B** (`@cf/google/gemma-4-26b-a4b-it`) & **Llama 4 Scout 109B** (`@cf/meta/llama-4-scout-17b-16e-instruct`) for Fun Arcade & high-speed failover
3. **AI Visual & Image Generation (`/api/image`)**:
   - **Black Forest Labs FLUX.2 Klein 4B** (`@cf/black-forest-labs/flux-2-klein-4b`) with exact aspect ratios (`9:16`, `1:1`, `16:9`, `4:3`) and **FLUX.1 Schnell** fallback
   - **Puter Serverless Backup**: **GPT-5.5** & **Gemini 3.8 Flash** for chat/vision + **GPT Image 2.6 Flare** for image generation, plus offline-safe Canvas artwork synthesis.

## Security Hardening

- **Authentication**: 210,000-round salted **PBKDF2-SHA256** (with seamless upgrade of legacy accounts), constant-time hash comparison, live password strength policy, progressive brute-force cooldown lockout, and 14-day expiring validated sessions.
- **API & Edge Protection**: Strict `Origin`/`Referer` + `Sec-Fetch-Site` enforcement, bounded JSON body parsing before deserialization, per-IP sliding-window rate limits (separate tighter limits for `/api/image`), strict raster-only MIME validation (blocking SVG XSS), sanitized error responses, header-based Gemini API keys, and optional HMAC-SHA256 client session tokens.
- **HTTP & Database Rules**: HSTS preload, `COOP`, `CORP`, `object-src 'none'`, `upgrade-insecure-requests`, write-only append-only `/collected_data`, immutable account identity checks, and monotonic non-decreasing daily quota validation in `database.rules.json`.

## Sections (`Home · Lesson · Fun · Homework · Office`)

- **Lesson**: Ask about any topic or subject (English or Vietnamese) and receive **Answer & Core Explanation**, **How to Do It**, and **What to Do to Improve**.
- **Fun**: Play AI-generated **Jigsaw Puzzle**, **ABCD Quiz**, **Memory Match**, **True / False Blitz**, and **Word Scramble**.
- **Homework**: Describe a problem or upload a homework photo for a clear **Answer** plus step-by-step **Why & How**.
- **Office & Poster Studio**:
  - **PowerPoint Studio (`.pptx`)**: Custom user design prompts (dynamic WCAG-contrast-checked palettes + 8 curated themes), **automatic AI image generation & insertion into slides**, 9 modern layouts (`Visual Cover`, `Cover Hero`, `Visual Split`, `Cards Grid`, `KPI Metrics`, `Split Panel`, `Timeline`, `Compare A/B`, `Structured` — Quote layout removed), in-editor AI image generator & photo replacement, drag/resize canvas, fullscreen Present mode, and native `.pptx` export.
  - **Poster Studio (`9:16` · `1:1` · `16:9`)**: Create AI-designed posters with changeable background & foreground photos (upload or FLUX.2 AI regenerate), inline editable headings/badges/info cards/CTA pills, 8 poster themes, 4 layout presets, live ratio switching, and direct high-resolution PNG/JPG downloads in **9:16** (`1080×1920`), **1:1** (`1080×1080`), or **16:9** (`1920×1080`).
  - **Word Studio (`.docx`)**: Publication themes, callouts, inline editable tables, images, and styled `.docx` export.
  - **Excel Studio (`.xlsx`)**: Live formula engine, KPI cards, real-time bar chart, multi-sheet tabs, and `.xlsx` export.

## Team

- **Huỳnh Khang** | Creator
- **Duy Khang** | Contributor
- **Mỹ Hạnh** | Tester
- **Nhật Hoàng** | Tester

## License

MIT License — see [LICENSE](./LICENSE).
