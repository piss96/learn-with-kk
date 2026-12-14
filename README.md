# KK Studio

**Free & Open-Source Cloud AI Workspace — Home · Lesson · Fun · Homework · Office**

KK Studio is a free, open-source web application powered by **remote serverless cloud GPUs** — zero local model downloads, automatic English/Vietnamese prompt detection, and a Canva-inspired visual Office editor across every PC and phone browser.

## Smart Cloud AI Architecture

1. **Primary Reasoning & Design — OpenAI GPT-OSS 120B (`@cf/openai/gpt-oss-120b`) on Cloudflare Workers AI**
   - 120B parameter flagship model serving **Office** aesthetic design generation, **Lesson**, and text **Homework** at **4.2× higher Neuron efficiency** (`$0.75/M` output vs `$3.20/M`).
2. **Primary Vision & Fast Arcade — Google Gemma 4 26B A4B (`@cf/google/gemma-4-26b-a4b-it`)**
   - Multimodal Vision + 256K context serving **Homework Photo** solving and **Fun** game packs at **10.7× higher Neuron efficiency** (`$0.30/M` output), plus instant edge failover.
3. **Resilient Multi-Layer Fallbacks — Qwen 3.8 27B (`@cf/qwen/qwen3.8-27b`) & Puter Cloud (`google/gemini-3.8-flash`)**
   - Seamless edge & serverless failover if any single model is busy or daily limits are reached.
4. **Automatic Prompt-Language Detection**: Responds cleanly in **English** or **Vietnamese** based on the user's prompt language, independent of the UI display language.

## Login, Language & Sections (`Home · Lesson · Fun · Homework · Office`)

- **Liquid-Glass Login Page**: Dedicated Sign In / Sign Up landing screen over live upward particles; logging out returns cleanly to the login screen.
- **Vietnamese Default + Instant Switcher**: Defaults to **Vietnamese (`VI`)** with a compact `VI | EN` toggle directly to the left of the Light/Dark switch in the top-right corner.
- **Home**: Feature overview, 3-step guide, mission, data transparency notice, and team credits.
- **Lesson**: Ask about any topic or subject (English or Vietnamese) and receive three structured cards: **Answer & Core Explanation**, **How to Do It**, and **What to Do to Improve** — with a 1-click button to practice that topic in Fun.
- **Fun**: Type any subject or topic and play randomized AI-generated games: **Jigsaw Puzzle**, **ABCD Quiz**, **Memory Match**, **True / False Blitz**, and **Word Scramble**.
- **Homework**: Describe a problem or upload a homework picture to get a clear **Answer** box plus a dedicated **Why & How** box right underneath.
- **Office Studio (Canva-Grade Visual Editors)**:
  - **PowerPoint Studio (`.pptx`)**: Prompt-themed 8 palettes, 8 visual layouts (`Hero`, `Cards`, `KPI Metrics`, `Timeline`, `Split`, `Compare`, `Quote`, `Structured`), drag-to-move & resize elements directly on a 16:9 Canva canvas, insert headings/cards/KPIs/progress bars/shapes/images, undo/redo, speaker notes, fullscreen Present mode, and native `.pptx` export.
  - **Word Studio (`.docx`)**: Publication cover banner, 5 design themes, callout boxes, inline editable data tables, pull quotes, images, live outline, and styled `.docx` export.
  - **Excel Studio (`.xlsx`)**: 5 dashboard color themes, live formula engine (`SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `ROUND`, `IF`), live KPI summary cards, real-time SVG bar chart, currency/percent formatting, sorting, multi-sheet tabs, and `.xlsx` export.

## Team

- **Huỳnh Khang** | Creator
- **Duy Khang** | Contributor
- **Mỹ Hạnh** | Tester
- **Nhật Hoàng** | Tester

## License

MIT License — see [LICENSE](./LICENSE).
