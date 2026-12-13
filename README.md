# Learn with KK — Free & Open-Source Local AI Learning Studio

**Learn with KK** is a 100% free, non-profit, open-source creative learning workspace inspired by **Google Flow**. Every AI capability runs **locally inside the visitor's browser** — zero paid cloud AI keys required.

---

## Core Features

1. **On-Device Local AI Runtime (`src/services/localAiService.ts`)**
   - **KK Instant Local Engine**: Zero-download, instant bilingual (`English` + `Tiếng Việt`) educational synthesis and Wikipedia open-knowledge integration.
   - **WebLLM (WebGPU)**: Run quantized neural LLMs (`Qwen 2.5 1.5B`, `Llama 3.2 1B`, `SmolLM2 360M`) directly on the visitor's GPU.
   - **Transformers.js (WASM / CPU)**: Run `Qwen 2.5 0.5B Instruct` in WebAssembly on machines without WebGPU.
   - **Browser Built-in Nano AI**: Supports Chromium `window.LanguageModel` / `window.ai` when enabled.

2. **Google Flow-Style Projects & Living Memory**
   - Create multi-topic learning projects (pick presets or add custom topics).
   - Each project workspace opens into **three integrated sections**:
     - **Learn**: Conversational local AI tutor with Text-to-Speech that automatically extracts key concepts, formulas, and facts into your **Project Memory** rail.
     - **Play**: Choose **how many quizzes** to answer (1–25) across **5 quiz varieties** (*ABCD Multiple Choice*, *Listening Audio*, *Writing & Short Answer*, *True/False*, and *Concept Matching*), plus **3 playable Mini-Games** (*Memory Card Match*, *Knowledge Orbit Catcher*, and *60s Concept Unscramble*).
     - **Create**: Create new deliverables or upload existing files to edit across **PowerPoint (`.pptx`)**, **Word (`.docx`)**, **Excel (`.xlsx`)**, **Google Docs**, and **Images & Diagrams** (video intentionally excluded). Enforces sustainable daily limits of **10 generations/day** and **15 edits/day** per user.

3. **Authentication & Firebase Realtime Database Sync**
   - Sign up and log in via **Google**, **Apple**, or **Email & Password**.
   - Pre-connected to `https://learn-with-kk-default-rtdb.asia-southeast1.firebasedatabase.app/` with security & quota validation rules in [`database.rules.json`](./database.rules.json).
   - Optional native Firebase OAuth popup configuration via `.env` (see [`.env.example`](./.env.example)) or the in-app **Firebase OAuth Config** modal.

4. **Appearance & Bilingual Support**
   - **Themes**: `Light`, `Dark`, and `System` in pure Vanilla CSS.
   - **Languages**: `English` and `Tiếng Việt`.

---

## Quick Start

```bash
npm install
npm run dev
```

## License

Released under the [MIT License](./LICENSE). Free and open-source for everyone.
