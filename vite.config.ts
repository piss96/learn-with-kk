import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['onnxruntime-node', '@mlc-ai/web-llm', '@huggingface/transformers'],
  },
  build: {
    target: 'esnext',
  },
});
