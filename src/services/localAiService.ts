import { getSeedConceptsForTopics } from '../data/knowledgeSeed';
import type {
  ArtifactFormat,
  CreatedArtifact,
  DocSectionItem,
  ImageStudioState,
  Language,
  LearningProject,
  LocalAIEngineId,
  LocalAIModelOption,
  MemoryItem,
  QuizQuestion,
  QuizQuestionType,
  SheetData,
  SlideItem,
} from '../types/app';

export const LOCAL_AI_MODELS: LocalAIModelOption[] = [
  {
    id: 'instant-local',
    name: 'KK Instant Local Engine',
    runtime: 'Built-in Local',
    sizeLabel: '0 MB · Instant',
    bilingualScore: 'EN + VI Native',
  },
  {
    id: 'webllm-smollm2-360m',
    name: 'SmolLM2 360M Instruct',
    runtime: 'WebGPU (WebLLM)',
    sizeLabel: '~260 MB VRAM',
    bilingualScore: 'Fast English',
    modelRepoId: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    requiresWebGPU: true,
  },
  {
    id: 'webllm-qwen25-1.5b',
    name: 'Qwen 2.5 1.5B Instruct',
    runtime: 'WebGPU (WebLLM)',
    sizeLabel: '~980 MB VRAM',
    bilingualScore: 'Best EN + Tiếng Việt',
    modelRepoId: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    requiresWebGPU: true,
  },
  {
    id: 'webllm-llama32-1b',
    name: 'Llama 3.2 1B Instruct',
    runtime: 'WebGPU (WebLLM)',
    sizeLabel: '~740 MB VRAM',
    bilingualScore: 'Strong Reasoning',
    modelRepoId: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    requiresWebGPU: true,
  },
  {
    id: 'transformers-qwen25-0.5b',
    name: 'Qwen 2.5 0.5B (CPU/WASM)',
    runtime: 'WASM / CPU (Transformers.js)',
    sizeLabel: '~390 MB Cache',
    bilingualScore: 'EN + VI (No GPU needed)',
    modelRepoId: 'onnx-community/Qwen2.5-0.5B-Instruct',
    requiresWebGPU: false,
  },
  {
    id: 'chrome-nano',
    name: 'Browser Built-in Nano AI',
    runtime: 'Chrome On-Device',
    sizeLabel: 'System Built-in',
    bilingualScore: 'Zero Download (if enabled)',
  },
];

export function isWebGPUSupported(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

// Singleton runtime instances inside visitor's browser memory
let activeWebLlmEngine: {
  modelId: string;
  chat: {
    completions: {
      create: (opts: unknown) => Promise<AsyncIterable<{ choices: Array<{ delta?: { content?: string } }> }> | { choices: Array<{ message?: { content?: string } }> }>;
    };
  };
} | null = null;

let activeTransformersPipeline: ((messages: Array<{ role: string; content: string }>, opts?: Record<string, unknown>) => Promise<unknown>) | null = null;
let loadedEngineId: LocalAIEngineId = 'instant-local';

export function getLoadedEngineId(): LocalAIEngineId {
  return loadedEngineId;
}

export async function initializeLocalEngine(
  engineId: LocalAIEngineId,
  onProgress?: (statusText: string, percent: number) => void
): Promise<LocalAIEngineId> {
  if (engineId === 'instant-local') {
    loadedEngineId = 'instant-local';
    onProgress?.('Instant Local Engine active', 100);
    return loadedEngineId;
  }

  if (engineId === 'chrome-nano') {
    const hasPromptApi = Boolean(window.LanguageModel?.create || window.ai?.languageModel?.create);
    if (!hasPromptApi) {
      throw new Error(
        'Chrome Built-in On-Device AI is not enabled in this browser. Try Instant Local Engine, WebGPU (WebLLM), or WASM (Transformers.js).'
      );
    }
    loadedEngineId = 'chrome-nano';
    onProgress?.('Browser Built-in Nano AI ready', 100);
    return loadedEngineId;
  }

  const modelMeta = LOCAL_AI_MODELS.find((m) => m.id === engineId);
  if (!modelMeta) throw new Error('Unknown local model');

  if (modelMeta.runtime === 'WebGPU (WebLLM)') {
    if (!isWebGPUSupported()) {
      throw new Error('WebGPU is not available on this device/browser. Switch to Qwen 2.5 0.5B (CPU/WASM) or Instant Local Engine.');
    }
    onProgress?.(`Loading ${modelMeta.name} via WebGPU...`, 4);
    const webllmUrl = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.80/+esm';
    const webllm = (await import(/* @vite-ignore */ webllmUrl)) as {
      CreateMLCEngine: (
        modelId: string,
        opts: { initProgressCallback: (report: { text: string; progress: number }) => void }
      ) => Promise<{ chat: unknown }>;
    };
    const engine = await webllm.CreateMLCEngine(modelMeta.modelRepoId!, {
      initProgressCallback: (report: { text: string; progress: number }) => {
        onProgress?.(report.text, Math.round((report.progress || 0) * 100));
      },
    });
    activeWebLlmEngine = {
      modelId: modelMeta.modelRepoId!,
      chat: engine.chat as unknown as NonNullable<typeof activeWebLlmEngine>['chat'],
    };
    loadedEngineId = engineId;
    onProgress?.(`${modelMeta.name} running locally on GPU`, 100);
    return loadedEngineId;
  }

  if (modelMeta.runtime === 'WASM / CPU (Transformers.js)') {
    onProgress?.(`Downloading ${modelMeta.name} ONNX weights to browser cache...`, 8);
    const cdnUrl = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
    const transformers = (await import(/* @vite-ignore */ cdnUrl)) as {
      pipeline: (
        task: string,
        model: string,
        opts: Record<string, unknown>
      ) => Promise<unknown>;
    };
    const pipe = await transformers.pipeline('text-generation', modelMeta.modelRepoId!, {
      dtype: 'q4',
      progress_callback: (p: { status?: string; progress?: number; file?: string }) => {
        const pct = typeof p.progress === 'number' ? Math.round(p.progress) : 35;
        onProgress?.(`${p.status || 'Caching'} ${p.file || ''}`.trim(), pct);
      },
    });
    activeTransformersPipeline = pipe as unknown as typeof activeTransformersPipeline;
    loadedEngineId = engineId;
    onProgress?.(`${modelMeta.name} ready in WebAssembly`, 100);
    return loadedEngineId;
  }

  return 'instant-local';
}

/* --------------------------------------------------------------------------
   Client-side Open Educational Lookup (Wikipedia REST — runs in visitor browser)
   -------------------------------------------------------------------------- */

async function fetchOpenTopicSummary(query: string, lang: Language): Promise<{ title: string; extract: string } | null> {
  const cleaned = query
    .replace(/^(what is|explain|tell me about|how does|define|giải thích|cho mình hỏi|là gì|tóm tắt|về)\s+/i, '')
    .replace(/[?!.,]+$/g, '')
    .trim();
  if (!cleaned || cleaned.length < 2) return null;

  const wikiLang = lang === 'vi' ? 'vi' : 'en';
  try {
    const searchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      cleaned
    )}&limit=1&namespace=0&format=json&origin=*`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return null;
    const searchJson = (await searchRes.json()) as [string, string[]];
    const bestTitle = searchJson?.[1]?.[0];
    if (!bestTitle) return null;

    const sumRes = await fetch(
      `https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(bestTitle)}`
    );
    if (!sumRes.ok) return null;
    const sumJson = (await sumRes.json()) as { title?: string; extract?: string };
    if (sumJson?.extract && sumJson.extract.length > 40) {
      return { title: sumJson.title || bestTitle, extract: sumJson.extract };
    }
  } catch {
    // Offline completely fine — falls back to local seed bank
  }
  return null;
}

/* --------------------------------------------------------------------------
   Chat Generation + Automatic Project Memory Extraction
   -------------------------------------------------------------------------- */

export async function generateLearnChatResponse(params: {
  engineId: LocalAIEngineId;
  project: LearningProject;
  userPrompt: string;
  lang: Language;
  onToken?: (partial: string) => void;
}): Promise<{ reply: string; newMemories: MemoryItem[]; engineLabel: string }> {
  const { engineId, project, userPrompt, lang, onToken } = params;
  const topicsList = project.topics.join(', ');
  const existingMemoryContext = project.memory
    .slice(0, 8)
    .map((m) => `- ${m.term}: ${m.definition}`)
    .join('\n');

  const systemInstruction =
    lang === 'vi'
      ? `Bạn là trợ lý học tập AI cục bộ của Learn with KK. Chủ đề dự án: ${topicsList}. Trình độ: ${project.level}.
Hãy trả lời rõ ràng, thân thiện bằng Tiếng Việt. Luôn nêu bật 2-3 khái niệm quan trọng theo định dạng "**Thuật ngữ**: Giải thích ngắn gọn" để hệ thống lưu vào Bộ nhớ Dự án phục vụ phần Chơi Quiz và Sáng tạo tài liệu.`
      : `You are Learn with KK's local on-device AI tutor. Project topics: ${topicsList}. Level: ${project.level}.
Respond clearly and engagingly in English. Always highlight 2-3 key concepts formatted as "**Concept Name**: Crisp explanation" so the workspace automatically stores them in Project Memory for Play quizzes and Create documents.`;

  // 1. Real WebGPU Neural LLM via WebLLM
  if (engineId.startsWith('webllm-') && activeWebLlmEngine) {
    try {
      const historyMsgs = project.messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
      const stream = (await activeWebLlmEngine.chat.completions.create({
        messages: [
          { role: 'system', content: systemInstruction },
          ...historyMsgs,
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.65,
        max_tokens: 620,
        stream: true,
      })) as AsyncIterable<{ choices: Array<{ delta?: { content?: string } }> }>;

      let fullText = '';
      for await (const chunk of stream) {
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta) {
          fullText += delta;
          onToken?.(fullText);
        }
      }
      if (fullText.trim()) {
        const extracted = extractMemoriesFromText(fullText, userPrompt, project, lang);
        return { reply: fullText.trim(), newMemories: extracted, engineLabel: 'WebGPU Local LLM' };
      }
    } catch {
      // Fall through gracefully to Instant Local Synthesis
    }
  }

  // 2. Real WASM / CPU Neural LLM via Transformers.js
  if (engineId === 'transformers-qwen25-0.5b' && activeTransformersPipeline) {
    try {
      const out = (await activeTransformersPipeline(
        [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
        { max_new_tokens: 380, temperature: 0.6 }
      )) as Array<{ generated_text?: Array<{ role: string; content: string }> | string }>;

      let generated = '';
      const raw = out?.[0]?.generated_text;
      if (Array.isArray(raw)) {
        generated = raw[raw.length - 1]?.content || '';
      } else if (typeof raw === 'string') {
        generated = raw;
      }
      if (generated.trim()) {
        onToken?.(generated.trim());
        const extracted = extractMemoriesFromText(generated, userPrompt, project, lang);
        return { reply: generated.trim(), newMemories: extracted, engineLabel: 'Transformers.js WASM' };
      }
    } catch {
      // Fall through gracefully
    }
  }

  // 3. Browser Built-in Nano AI (window.LanguageModel / window.ai)
  if (engineId === 'chrome-nano') {
    try {
      if (window.LanguageModel?.create) {
        const session = await window.LanguageModel.create({
          initialPrompts: [{ role: 'system', content: systemInstruction }],
        });
        const reply = await session.prompt(userPrompt);
        onToken?.(reply);
        return {
          reply,
          newMemories: extractMemoriesFromText(reply, userPrompt, project, lang),
          engineLabel: 'Chrome Nano On-Device',
        };
      } else if (window.ai?.languageModel?.create) {
        const session = await window.ai.languageModel.create({ systemPrompt: systemInstruction });
        const reply = await session.prompt(userPrompt);
        onToken?.(reply);
        return {
          reply,
          newMemories: extractMemoriesFromText(reply, userPrompt, project, lang),
          engineLabel: 'Chrome Nano On-Device',
        };
      }
    } catch {
      // Fall through gracefully
    }
  }

  // 4. Instant On-Device Synthesis Engine (0 MB, <120ms, works everywhere)
  const wiki = await fetchOpenTopicSummary(userPrompt, lang);
  const topicSeeds = getSeedConceptsForTopics([userPrompt, ...project.topics], lang);

  const lowerPrompt = userPrompt.toLowerCase();
  const matchedSeeds = topicSeeds
    .filter(
      (s) =>
        lowerPrompt.includes(s.term.toLowerCase().split(' ')[0]) ||
        s.definition.toLowerCase().split(' ').some((w) => w.length > 4 && lowerPrompt.includes(w))
    )
    .slice(0, 3);

  const chosenSeeds = (matchedSeeds.length > 0 ? matchedSeeds : topicSeeds).slice(0, 3);

  let synthesized = '';
  if (lang === 'vi') {
    const intro = wiki
      ? `### ${wiki.title}\n${wiki.extract}\n\n`
      : `Cùng khám phá câu hỏi của bạn về **${userPrompt.trim()}** trong ngữ cảnh chủ đề **${topicsList || 'Học tập'}**:\n\n`;

    const bullets = chosenSeeds
      .map((s) => `- **${s.term}**: ${s.definition}`)
      .join('\n');

    const memoryBridge = existingMemoryContext
      ? `\n\n**Liên kết với kiến thức đã lưu của bạn:** Mình đã kết nối nội dung này với ${project.memory.length} ghi nhớ trước đó trong dự án để bạn có thể luyện tập ngay ở mục **Chơi & Quiz** hoặc xuất file `.concat(
          `PPTX / DOCX / XLSX / Hình ảnh ở mục **Sáng tạo**.`
        )
      : `\n\n*Mình đã tự động lưu các khái niệm cốt lõi phía trên vào **Bộ nhớ Kiến thức** của dự án để bạn làm Quiz, chơi Mini-Games hoặc tạo tài liệu bất cứ lúc nào!*`;

    synthesized = `${intro}**Các khái niệm & ý chính cần nắm vững:**\n${bullets}${memoryBridge}`;
  } else {
    const intro = wiki
      ? `### ${wiki.title}\n${wiki.extract}\n\n`
      : `Here is a structured breakdown for **"${userPrompt.trim()}"** tailored to your **${topicsList || 'Study'}** workspace:\n\n`;

    const bullets = chosenSeeds
      .map((s) => `- **${s.term}**: ${s.definition}`)
      .join('\n');

    const memoryBridge = existingMemoryContext
      ? `\n\n**Connected to your Project Memory:** I linked these takeaways with your ${project.memory.length} existing project notes so they are immediately available in **Play** (Quizzes & Mini-Games) and **Create** (PPTX, DOCX, XLSX, Google Docs & Visuals).`
      : `\n\n*I have saved these key concepts into your **Project Memory** on the left — head to **Play** anytime for custom quizzes & games, or **Create** to turn them into slides, documents, sheets, or diagrams!*`;

    synthesized = `${intro}**Key Concepts & Takeaways:**\n${bullets}${memoryBridge}`;
  }

  // Smooth progressive reveal for tactile responsiveness
  onToken?.(synthesized);
  const extracted = extractMemoriesFromText(synthesized, userPrompt, project, lang, wiki);
  return {
    reply: synthesized,
    newMemories: extracted,
    engineLabel: 'KK Instant Local',
  };
}

export function extractMemoriesFromText(
  aiText: string,
  userPrompt: string,
  project: LearningProject,
  lang: Language,
  wiki?: { title: string; extract: string } | null
): MemoryItem[] {
  const existingTerms = new Set(project.memory.map((m) => m.term.toLowerCase()));
  const results: MemoryItem[] = [];
  const defaultTopic = project.topics[0] || (lang === 'vi' ? 'Tổng hợp' : 'General');

  if (wiki && !existingTerms.has(wiki.title.toLowerCase())) {
    const firstSentence = wiki.extract.split(/(?<=[.!?])\s+/)[0] || wiki.extract.slice(0, 180);
    results.push({
      id: `mem_${crypto.randomUUID().slice(0, 10)}`,
      term: wiki.title,
      definition: firstSentence.slice(0, 220),
      category: 'fact',
      topic: defaultTopic,
      createdAt: Date.now(),
    });
    existingTerms.add(wiki.title.toLowerCase());
  }

  // Extract **Term**: Definition patterns from AI output
  const regex = /\*\*([^*:\n]{2,56})\*\*\s*[:—-]\s*([^\n]{15,260})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(aiText)) !== null && results.length < 4) {
    const term = match[1].trim();
    const def = match[2].trim();
    const lower = term.toLowerCase();
    if (
      !existingTerms.has(lower) &&
      !lower.includes('key concept') &&
      !lower.includes('khái niệm') &&
      !lower.includes('connected to') &&
      !lower.includes('liên kết với')
    ) {
      results.push({
        id: `mem_${crypto.randomUUID().slice(0, 10)}`,
        term,
        definition: def,
        category: def.includes('=') ? 'formula' : 'concept',
        topic: defaultTopic,
        createdAt: Date.now(),
      });
      existingTerms.add(lower);
    }
  }

  // Ensure at least 1 memory is captured if the user taught/asked a direct fact
  if (results.length === 0 && userPrompt.trim().length > 6) {
    const cleanTerm = userPrompt.trim().slice(0, 48).replace(/[?!.]+$/, '');
    if (!existingTerms.has(cleanTerm.toLowerCase())) {
      const cleanSummary = aiText
        .replace(/[#*`]/g, '')
        .split(/\n+/)
        .find((line) => line.trim().length > 28);
      if (cleanSummary) {
        results.push({
          id: `mem_${crypto.randomUUID().slice(0, 10)}`,
          term: cleanTerm,
          definition: cleanSummary.trim().slice(0, 210),
          category: 'concept',
          topic: defaultTopic,
          createdAt: Date.now(),
        });
      }
    }
  }

  return results;
}

/* --------------------------------------------------------------------------
   Play Section: Multi-Variety Quiz Generator & Written Answer Semantic Grader
   -------------------------------------------------------------------------- */

export function getEffectiveStudyPool(project: LearningProject, lang: Language): MemoryItem[] {
  const seeds = getSeedConceptsForTopics(project.topics, lang).map((s, idx) => ({
    id: `seed_${idx}`,
    term: s.term,
    definition: s.definition,
    category: s.category,
    topic: s.topic,
    createdAt: Date.now() - idx * 1000,
  }));

  const combined = [...project.memory];
  const seen = new Set(combined.map((m) => m.term.toLowerCase()));
  for (const s of seeds) {
    if (!seen.has(s.term.toLowerCase())) {
      combined.push(s);
      seen.add(s.term.toLowerCase());
    }
  }
  return combined;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateProjectQuizzes(params: {
  project: LearningProject;
  count: number;
  types: QuizQuestionType[];
  lang: Language;
}): QuizQuestion[] {
  const { project, count, lang } = params;
  const activeTypes: QuizQuestionType[] = params.types.length > 0 ? params.types : ['abcd', 'listening', 'writing', 'true_false'];
  const pool = getEffectiveStudyPool(project, lang);
  const questions: QuizQuestion[] = [];

  for (let i = 0; i < count; i++) {
    const item = pool[i % pool.length];
    const qType = activeTypes[i % activeTypes.length];
    const distractors = shuffle(pool.filter((p) => p.term !== item.term)).slice(0, 3);

    if (qType === 'abcd') {
      const askForTerm = i % 2 === 0;
      const options = askForTerm
        ? shuffle([item.term, ...distractors.map((d) => d.term)])
        : shuffle([item.definition, ...distractors.map((d) => d.definition)]);
      questions.push({
        id: `qz_${i}_${Date.now()}`,
        type: 'abcd',
        topic: item.topic,
        prompt: askForTerm
          ? lang === 'vi'
            ? `Thuật ngữ nào khớp với định nghĩa sau?\n"${item.definition}"`
            : `Which concept matches the following description?\n"${item.definition}"`
          : lang === 'vi'
          ? `Phát biểu nào giải thích chính xác nhất về "${item.term}"?`
          : `Which statement accurately explains "${item.term}"?`,
        options,
        correctAnswer: askForTerm ? item.term : item.definition,
        explanation: `${item.term}: ${item.definition}`,
      });
    } else if (qType === 'listening') {
      const options = shuffle([item.term, ...distractors.map((d) => d.term)]);
      questions.push({
        id: `qz_${i}_${Date.now()}`,
        type: 'listening',
        topic: item.topic,
        prompt:
          lang === 'vi'
            ? ' Bấm nghe đoạn giải thích bằng âm thanh và chọn đúng khái niệm được nhắc tới:'
            : 'Listen to the spoken explanation and select the concept being described:',
        audioText:
          lang === 'vi'
            ? `Hãy lắng nghe kỹ định nghĩa sau: ${item.definition}. Đây là khái niệm nào?`
            : `Listen carefully to this concept explanation: ${item.definition}. Which term does this describe?`,
        options,
        correctAnswer: item.term,
        explanation: `${item.term} — ${item.definition}`,
      });
    } else if (qType === 'writing') {
      const askTerm = i % 2 === 1;
      const keywords = (askTerm ? item.term : item.definition)
        .toLowerCase()
        .replace(/[^a-z0-9à-ỹ\s]/gi, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 6);

      questions.push({
        id: `qz_${i}_${Date.now()}`,
        type: 'writing',
        topic: item.topic,
        prompt: askTerm
          ? lang === 'vi'
            ? `Viết tên thuật ngữ hoặc khái niệm tương ứng với mô tả:\n"${item.definition}"`
            : `Write the exact concept or term described below:\n"${item.definition}"`
          : lang === 'vi'
          ? `Hãy viết giải thích ngắn gọn theo ý hiểu của bạn về: "${item.term}"`
          : `In your own words, write a concise explanation of: "${item.term}"`,
        correctAnswer: askTerm ? item.term : item.definition,
        acceptableKeywords: keywords,
        explanation: `${item.term}: ${item.definition}`,
      });
    } else if (qType === 'true_false') {
      const isTrue = Math.random() > 0.45;
      const swapped = distractors[0] || item;
      const shownDef = isTrue || swapped.term === item.term ? item.definition : swapped.definition;
      const trueLabel = lang === 'vi' ? 'Đúng' : 'True';
      const falseLabel = lang === 'vi' ? 'Sai' : 'False';
      const actuallyTrue = shownDef === item.definition;

      questions.push({
        id: `qz_${i}_${Date.now()}`,
        type: 'true_false',
        topic: item.topic,
        prompt:
          lang === 'vi'
            ? `Nhận định sau Đúng hay Sai?\n"${item.term}" có nghĩa là: ${shownDef}`
            : `True or False?\n"${item.term}" is defined as: ${shownDef}`,
        options: [trueLabel, falseLabel],
        correctAnswer: actuallyTrue ? trueLabel : falseLabel,
        explanation: `${item.term}: ${item.definition}`,
      });
    } else {
      // matching
      const pairItems = [item, ...distractors].slice(0, 4);
      questions.push({
        id: `qz_${i}_${Date.now()}`,
        type: 'matching',
        topic: item.topic,
        prompt:
          lang === 'vi'
            ? 'Ghép từng khái niệm bên trái với định nghĩa chính xác bên phải:'
            : 'Match each concept on the left with its accurate explanation on the right:',
        matchingPairs: pairItems.map((p) => ({
          left: p.term,
          right: p.definition,
        })),
        correctAnswer: 'ALL_MATCHED',
        explanation: pairItems.map((p) => `• ${p.term}: ${p.definition}`).join('\n'),
      });
    }
  }

  return questions;
}

export function gradeWrittenAnswer(userInput: string, question: QuizQuestion): { passed: boolean; similarity: number } {
  const cleanUser = userInput.trim().toLowerCase();
  if (!cleanUser) return { passed: false, similarity: 0 };

  const cleanTarget = question.correctAnswer.trim().toLowerCase();
  if (cleanUser === cleanTarget || cleanUser.includes(cleanTarget) || (cleanUser.length >= 4 && cleanTarget.includes(cleanUser))) {
    return { passed: true, similarity: 100 };
  }

  const kws = question.acceptableKeywords || [];
  if (kws.length === 0) {
    return { passed: cleanUser.length > 8, similarity: 70 };
  }

  let hits = 0;
  for (const kw of kws) {
    if (cleanUser.includes(kw)) hits++;
  }
  const ratio = Math.round((hits / Math.max(1, Math.min(kws.length, 3))) * 100);
  return {
    passed: hits >= Math.min(2, kws.length) || ratio >= 50,
    similarity: Math.min(100, ratio),
  };
}

/* --------------------------------------------------------------------------
   Create & Edit Studio: Local AI Deliverable Synthesis & Editing
   -------------------------------------------------------------------------- */

export async function synthesizeArtifactWithLocalAi(params: {
  format: ArtifactFormat;
  prompt: string;
  project: LearningProject;
  lang: Language;
}): Promise<CreatedArtifact> {
  const { format, prompt, project, lang } = params;
  const pool = getEffectiveStudyPool(project, lang);
  const titleBase =
    prompt.trim().length > 4
      ? prompt.trim().slice(0, 54)
      : `${project.title} — ${lang === 'vi' ? 'Tổng hợp Kiến thức' : 'Study Guide'}`;

  const now = Date.now();
  const baseArtifact: CreatedArtifact = {
    id: `art_${crypto.randomUUID().slice(0, 10)}`,
    title: titleBase,
    format,
    mode: 'generated',
    prompt,
    themePalette: 'obsidian',
    editCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  if (format === 'pptx') {
    const selected = pool.slice(0, 6);
    const slides: SlideItem[] = [
      {
        id: 'sl_1',
        title: project.title,
        subtitle: prompt.trim() || (lang === 'vi' ? 'Bài thuyết trình tổng hợp từ Bộ nhớ Dự án' : 'Knowledge Synthesis Deck from Project Memory'),
        bullets: [
          lang === 'vi' ? `Chủ đề: ${project.topics.join(', ')}` : `Topics: ${project.topics.join(', ')}`,
          lang === 'vi' ? `${pool.length} khái niệm cốt lõi đã học` : `${pool.length} core concepts synthesized locally`,
        ],
        notes: lang === 'vi' ? 'Slide mở đầu giới thiệu chủ đề dự án.' : 'Opening overview slide introducing project topics.',
      },
      ...selected.slice(0, 4).map((m, idx) => ({
        id: `sl_${idx + 2}`,
        title: m.term,
        subtitle: `${m.topic} · ${m.category.toUpperCase()}`,
        bullets: [
          m.definition,
          lang === 'vi'
            ? `Ứng dụng thực tế: Kết nối "${m.term}" vào giải quyết bài toán ${project.topics[0] || 'chuyên ngành'}.`
            : `Practical Application: Apply "${m.term}" when analyzing real-world ${project.topics[0] || 'domain'} problems.`,
          lang === 'vi'
            ? `Câu hỏi tự kiểm tra: Bạn sẽ giải thích "${m.term}" trong 1 câu như thế nào?`
            : `Self-Check Prompt: How would you explain "${m.term}" in one crisp sentence?`,
        ],
        notes: m.definition,
      })),
      {
        id: 'sl_summary',
        title: lang === 'vi' ? 'Tổng kết & Ôn tập Nhanh' : 'Key Takeaways & Review',
        subtitle: lang === 'vi' ? 'Sẵn sàng cho phiên Quiz tiếp theo' : 'Ready for active recall practice',
        bullets: selected.map((m) => `${m.term}: ${m.definition.slice(0, 95)}${m.definition.length > 95 ? '...' : ''}`),
      },
    ];
    return { ...baseArtifact, slides };
  }

  if (format === 'docx' || format === 'gdocs') {
    const selected = pool.slice(0, 6);
    const docSections: DocSectionItem[] = [
      {
        id: 'sec_intro',
        heading: lang === 'vi' ? `1. Tổng quan Chủ đề: ${project.title}` : `1. Executive Study Overview: ${project.title}`,
        paragraphs: [
          lang === 'vi'
            ? `Tài liệu này được tổng hợp cục bộ dựa trên yêu cầu "${prompt || project.title}" cùng Bộ nhớ Kiến thức đã tích lũy trong dự án (${project.topics.join(', ')}).`
            : `This study document was synthesized locally from your prompt "${prompt || project.title}" and the accumulated Project Memory across (${project.topics.join(', ')}).`,
        ],
        callout:
          lang === 'vi'
            ? `Mục tiêu trọng tâm: Nắm vững ${selected.length} khái niệm nền tảng và vận dụng linh hoạt.`
            : `Core Objective: Master ${selected.length} foundational concepts and connect theory to practice.`,
      },
      {
        id: 'sec_concepts',
        heading: lang === 'vi' ? '2. Phân tích Khái niệm & Ghi nhớ Cốt lõi' : '2. Core Concepts & Detailed Notes',
        paragraphs: [
          lang === 'vi'
            ? 'Dưới đây là hệ thống thuật ngữ, công thức và giải thích đã được trích xuất từ quá trình học tập:'
            : 'Below are the structured definitions, principles, and takeaways gathered during your learning sessions:',
        ],
        bullets: selected.map((m) => `${m.term} — ${m.definition}`),
      },
      {
        id: 'sec_review',
        heading: lang === 'vi' ? '3. Câu hỏi Tự ôn tập & Thực hành' : '3. Active Recall & Practice Questions',
        paragraphs: [
          lang === 'vi'
            ? 'Hãy thử tự trả lời các câu hỏi dưới đây trước khi đối chiếu lại với Bộ nhớ Dự án:'
            : 'Test your comprehension by answering these synthesis prompts without peeking at the notes above:',
        ],
        bullets: selected.slice(0, 4).map((m, idx) =>
          lang === 'vi'
            ? `Câu ${idx + 1}: Giải thích bản chất của "${m.term}" và nêu một ví dụ thực tế.`
            : `Question ${idx + 1}: Explain the mechanism behind "${m.term}" and give a concrete example.`
        ),
      },
    ];
    return { ...baseArtifact, docSections };
  }

  if (format === 'xlsx') {
    const selected = pool.slice(0, 10);
    const sheet: SheetData = {
      sheetName: lang === 'vi' ? 'Bang_Kien_Thuc' : 'Study_Tracker',
      headers:
        lang === 'vi'
          ? ['STT', 'Khái niệm / Thuật ngữ', 'Phân loại', 'Chủ đề', 'Giải thích Chi tiết', 'Mức độ Nắm vững']
          : ['#', 'Concept / Term', 'Category', 'Topic', 'Detailed Explanation', 'Mastery Status'],
      rows: selected.map((m, idx) => [
        String(idx + 1),
        m.term,
        m.category.toUpperCase(),
        m.topic,
        m.definition,
        idx < project.memory.length
          ? lang === 'vi'
            ? 'Đã học trong Chat'
            : 'Learned in Chat'
          : lang === 'vi'
          ? 'Đang ôn tập'
          : 'In Review',
      ]),
    };
    return { ...baseArtifact, sheet };
  }

  // format === 'image' (Infographic / Mindmap / Diagram — NO video)
  const lower = prompt.toLowerCase();
  const style: ImageStudioState['style'] = lower.includes('mind') || lower.includes('sơ đồ tư duy')
    ? 'mindmap'
    : lower.includes('diagram') || lower.includes('sơ đồ')
    ? 'diagram'
    : lower.includes('poster')
    ? 'poster'
    : 'infographic';

  const imageState: ImageStudioState = {
    style,
    title: project.title,
    subtitle: prompt.trim() || project.topics.join(' · '),
    nodes: pool.slice(0, 5).map((m) => ({
      label: m.term,
      detail: m.definition.slice(0, 105) + (m.definition.length > 105 ? '…' : ''),
    })),
    palette: 'citrus',
    aspectRatio: '16:9',
    filters: { brightness: 100, contrast: 100, saturate: 100, invert: 0 },
    captionBadge: lang === 'vi' ? 'Tạo cục bộ bởi Learn with KK' : 'Locally Synthesized · Learn with KK',
  };
  return { ...baseArtifact, imageState };
}

export async function editArtifactWithLocalAi(params: {
  artifact: CreatedArtifact;
  editInstruction: string;
  project: LearningProject;
  lang: Language;
}): Promise<CreatedArtifact> {
  const { artifact, editInstruction, project, lang } = params;
  const instr = editInstruction.trim();
  const lower = instr.toLowerCase();
  const pool = getEffectiveStudyPool(project, lang);
  const updatedBase: CreatedArtifact = {
    ...artifact,
    mode: 'edited',
    prompt: instr,
    editCount: (artifact.editCount || 0) + 1,
    updatedAt: Date.now(),
  };

  const wantsVietnamese = lower.includes('vietnamese') || lower.includes('tiếng việt') || lower.includes('dịch sang việt');
  const wantsConcise = lower.includes('short') || lower.includes('concise') || lower.includes('ngắn gọn') || lower.includes('tóm tắt');

  if (artifact.format === 'pptx' && artifact.slides) {
    const editedSlides = artifact.slides.map((sl) => ({
      ...sl,
      bullets: sl.bullets.map((b) => (wantsConcise && b.length > 75 ? b.slice(0, 72) + '…' : b)),
    }));

    // Add or refine slide based on user edit instruction
    const extraConcept = pool[editedSlides.length % pool.length];
    editedSlides.push({
      id: `sl_edit_${Date.now()}`,
      title: wantsVietnamese ? `Bổ sung: ${instr.slice(0, 38)}` : `AI Edit Addition: ${instr.slice(0, 38)}`,
      subtitle: extraConcept ? extraConcept.topic : project.title,
      bullets: [
        `${lang === 'vi' || wantsVietnamese ? 'Yêu cầu chỉnh sửa' : 'Applied Edit'}: ${instr}`,
        extraConcept ? `${extraConcept.term}: ${extraConcept.definition}` : project.topics.join(', '),
      ],
      notes: instr,
    });

    return {
      ...updatedBase,
      themePalette: lower.includes('light') || lower.includes('sáng') ? 'paper' : lower.includes('amber') ? 'amber' : 'sage',
      slides: editedSlides,
    };
  }

  if ((artifact.format === 'docx' || artifact.format === 'gdocs') && artifact.docSections) {
    const sections = artifact.docSections.map((sec) => ({
      ...sec,
      paragraphs: sec.paragraphs.map((p) => (wantsConcise && p.length > 140 ? p.slice(0, 138) + '…' : p)),
    }));
    sections.push({
      id: `sec_edit_${Date.now()}`,
      heading:
        lang === 'vi' || wantsVietnamese
          ? `${sections.length + 1}. Phần Chỉnh sửa & Bổ sung AI`
          : `${sections.length + 1}. AI Revision & Expanded Notes`,
      paragraphs: [
        lang === 'vi' || wantsVietnamese
          ? `Đã cập nhật theo yêu cầu: "${instr}". Kết hợp dữ liệu từ chủ đề ${project.topics.join(', ')}.`
          : `Updated per your instruction: "${instr}", grounded in your ${project.topics.join(', ')} memory bank.`,
      ],
      bullets: pool.slice(0, 3).map((m) => `${m.term}: ${m.definition}`),
      callout: instr,
    });
    return { ...updatedBase, docSections: sections };
  }

  if (artifact.format === 'xlsx' && artifact.sheet) {
    const nextRows = [...artifact.sheet.rows];
    const extra = pool[nextRows.length % pool.length];
    nextRows.push([
      String(nextRows.length + 1),
      instr.slice(0, 36) || extra.term,
      'AI-EDIT',
      project.topics[0] || 'Study',
      `${instr} — ${extra.definition.slice(0, 110)}`,
      lang === 'vi' || wantsVietnamese ? 'Đã cập nhật' : 'AI Updated',
    ]);
    return {
      ...updatedBase,
      sheet: {
        ...artifact.sheet,
        rows: nextRows,
      },
    };
  }

  if (artifact.format === 'image' && artifact.imageState) {
    const cur = artifact.imageState;
    const nextPalette: ImageStudioState['palette'] = lower.includes('amber') || lower.includes('warm') || lower.includes('ấm')
      ? 'amber'
      : lower.includes('sage') || lower.includes('green') || lower.includes('xanh')
      ? 'sage'
      : lower.includes('light') || lower.includes('paper') || lower.includes('sáng')
      ? 'alabaster'
      : 'citrus';

    const nextStyle: ImageStudioState['style'] = lower.includes('mind') || lower.includes('tư duy')
      ? 'mindmap'
      : lower.includes('diagram') || lower.includes('sơ đồ')
      ? 'diagram'
      : cur.baseImageDataUrl
      ? 'photo_edit'
      : cur.style;

    return {
      ...updatedBase,
      imageState: {
        ...cur,
        style: nextStyle,
        palette: nextPalette,
        subtitle: instr,
        captionBadge: instr.slice(0, 48),
        filters: {
          brightness: lower.includes('bright') || lower.includes('sáng') ? 114 : lower.includes('dark') || lower.includes('tối') ? 88 : cur.filters.brightness,
          contrast: lower.includes('contrast') || lower.includes('tương phản') ? 118 : cur.filters.contrast,
          saturate: lower.includes('vivid') || lower.includes('rực rỡ') ? 128 : lower.includes('mono') || lower.includes('đen trắng') ? 0 : cur.filters.saturate,
          invert: lower.includes('invert') || lower.includes('đảo màu') ? 100 : cur.filters.invert,
        },
      },
    };
  }

  return updatedBase;
}
