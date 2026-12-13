# KK Studio

**Free & Open-Source On-Device AI Office & Homework Workspace**

KK Studio is a free, open-source web application that runs a single vision-language AI model (`onnx-community/Qwen3.5-0.8B-ONNX-OPT`) directly inside your browser via Transformers.js (WebGPU with automatic CPU/WASM fallback) — no paid AI server or API keys required.

## Key Features

- **Office Studio (`.pptx`, `.docx`, `.xlsx`)**
  - Describe what you want in **English or Vietnamese** to generate PowerPoint presentations, Word documents, or Excel spreadsheets with AI.
  - Upload existing `.pptx`, `.docx`, or `.xlsx`/`.csv` files to edit them with AI or manually inside dedicated visual GUIs:
    - **PowerPoint GUI**: Slide thumbnail rail, 16:9 editable slide canvas, slide themes, add/duplicate/reorder/delete slides (clean & focused — no transitions or animations).
    - **Word GUI**: Formatting ribbon (H1/H2/P, bold/italic/underline, bullet/numbered lists, alignment, undo/redo) with a live paper editor.
    - **Excel GUI**: Formula bar (`fx`), editable spreadsheet grid with live formula evaluation (`=SUM`, `=AVERAGE`, `=MIN`, `=MAX`, `=COUNT`, arithmetic), and row/column controls.
  - Export edited or AI-generated files straight back to `.pptx`, `.docx`, or `.xlsx`.
  - **Fair daily quotas** per account: **15 free AI generations/day** and **15 free AI edits/day** to conserve shared resources. Manual GUI edits and exports are unlimited.

- **Homework Solver (Text + Photo)**
  - Describe a homework problem in English or Vietnamese, upload a picture of it (or both).
  - Structured two-box layout (not a chat):
    1. **Answer** box at the top.
    2. **Why & How** box directly underneath explaining the reasoning step by step.

- **Projects, Accounts & Design**
  - Account sign up / log in synced to Firebase Realtime Database (`https://learn-with-kk-default-rtdb.asia-southeast1.firebasedatabase.app/`).
  - Left history sidebar lets you add projects, switch between Office and Homework within the same project, and delete history items with the `X` button.
  - Liquid-glass UI for both desktop and mobile browsers, with Light & Dark themes and an upward-drifting particle canvas (white particles in dark mode, black particles in light mode).

## Single Browser AI Model & Trade-offs

- **Model**: `onnx-community/Qwen3.5-0.8B-ONNX-OPT` (quantized `q4`, ~680 MB cached locally in the browser on first load).
- Supports both English and Vietnamese plus vision input for homework pictures.
- Runs locally on WebGPU when available and automatically falls back to CPU/WASM. Performance depends on device RAM and browser support.

## Data Transparency

Projects, daily quota counters, and prompt/task usage metadata are stored in Firebase Realtime Database to preserve your workspace and help improve the tool. Please avoid uploading sensitive personal passwords or private IDs.

## Development & Deployment

```bash
npm install
npm run dev
npm run lint
npm run build
```

Production assets are built into `dist/` and booted automatically from root `index.html`, so zero-config static hosting (such as Cloudflare Pages serving `/`) works out of the box.

## Team

- **Huỳnh Khang** | Creator
- **Duy Khang** | Contributor
- **Mỹ Hạnh** | Tester
- **Nhật Hoàng** | Tester

## License

MIT License — see [LICENSE](./LICENSE).
