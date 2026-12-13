declare module 'mammoth/mammoth.browser' {
  export function extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: unknown[] }>;
  export function convertToHtml(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: unknown[] }>;
}

declare module 'mammoth' {
  export function extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: unknown[] }>;
  export function convertToHtml(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: unknown[] }>;
}

interface Window {
  ai?: {
    languageModel?: {
      capabilities?: () => Promise<{ available: string }>;
      create?: (opts?: { systemPrompt?: string }) => Promise<{
        prompt: (text: string) => Promise<string>;
      }>;
    };
  };
  LanguageModel?: {
    availability?: () => Promise<string>;
    create?: (opts?: { initialPrompts?: Array<{ role: string; content: string }> }) => Promise<{
      prompt: (text: string) => Promise<string>;
    }>;
  };
}
