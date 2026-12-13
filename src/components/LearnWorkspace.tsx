import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Brain,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { generateLearnChatResponse } from '../services/localAiService';
import type { ChatMessage, Language, LearningProject, LocalAIEngineId, MemoryItem } from '../types/app';

interface LearnWorkspaceProps {
  lang: Language;
  project: LearningProject;
  engineId: LocalAIEngineId;
  onUpdateProject: (updated: LearningProject) => void;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} style={{ padding: '1px 5px', borderRadius: 5, background: 'var(--bg-elevated)' }}>
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedMessage(content: string): React.ReactNode {
  const lines = content.split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} style={{ height: 4 }} />;
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} style={{ fontSize: 16.5, marginTop: 4 }}>
              {renderInlineMarkdown(trimmed.slice(4))}
            </h3>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} style={{ display: 'flex', gap: 8, paddingLeft: 4 }}>
              <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>•</span>
              <span>{renderInlineMarkdown(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export const LearnWorkspace: React.FC<LearnWorkspaceProps> = ({
  lang,
  project,
  engineId,
  onUpdateProject,
}) => {
  const [memoryOpen, setMemoryOpen] = useState(true);
  const [input, setInput] = useState('');
  const [streamingReply, setStreamingReply] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  // Manual Memory Note Composer
  const [addingNote, setAddingNote] = useState(false);
  const [noteTerm, setNoteTerm] = useState('');
  const [noteDef, setNoteDef] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [project.messages.length, streamingReply]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const primaryTopic = project.topics[0] || (lang === 'vi' ? 'chủ đề này' : 'this subject');
  const starterPrompts =
    lang === 'vi'
      ? [
          `Giải thích các khái niệm nền tảng quan trọng nhất của ${primaryTopic} kèm ví dụ thực tế.`,
          `Cho mình 4 thuật ngữ cốt lõi và định nghĩa dễ nhớ về ${primaryTopic} để ôn thi.`,
          `Những sai lầm phổ biến khi học ${primaryTopic} là gì và cách khắc phục?`,
          `Tóm tắt lộ trình nắm vững ${project.topics.join(' & ')} cho người học.`,
        ]
      : [
          `Explain the foundational concepts of ${primaryTopic} using clear real-world analogies.`,
          `Give me 4 essential terms and crisp definitions in ${primaryTopic} for active recall.`,
          `What are the most common misconceptions in ${primaryTopic}, and how do they actually work?`,
          `Build a concise mental model connecting ${project.topics.join(' & ')}.`,
        ];

  const handleSend = async (promptText?: string) => {
    const cleanPrompt = (promptText ?? input).trim();
    if (!cleanPrompt || isGenerating) return;

    setInput('');
    setIsGenerating(true);
    setStreamingReply('');

    const userMsg: ChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 10)}`,
      role: 'user',
      content: cleanPrompt,
      createdAt: Date.now(),
    };

    const projectWithUserMsg: LearningProject = {
      ...project,
      messages: [...project.messages, userMsg],
      updatedAt: Date.now(),
    };
    onUpdateProject(projectWithUserMsg);

    try {
      const { reply, newMemories, engineLabel } = await generateLearnChatResponse({
        engineId,
        project: projectWithUserMsg,
        userPrompt: cleanPrompt,
        lang,
        onToken: (partial) => setStreamingReply(partial),
      });

      const assistantMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 10)}`,
        role: 'assistant',
        content: reply,
        extractedMemoryIds: newMemories.map((m) => m.id),
        engineUsed: engineLabel,
        createdAt: Date.now(),
      };

      onUpdateProject({
        ...projectWithUserMsg,
        messages: [...projectWithUserMsg.messages, assistantMsg],
        memory: [...newMemories, ...projectWithUserMsg.memory],
        updatedAt: Date.now(),
      });
    } finally {
      setStreamingReply(null);
      setIsGenerating(false);
    }
  };

  const handleAddManualMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTerm.trim() || !noteDef.trim()) return;
    const item: MemoryItem = {
      id: `mem_${crypto.randomUUID().slice(0, 10)}`,
      term: noteTerm.trim(),
      definition: noteDef.trim(),
      category: 'concept',
      topic: primaryTopic,
      pinned: true,
      createdAt: Date.now(),
    };
    onUpdateProject({
      ...project,
      memory: [item, ...project.memory],
      updatedAt: Date.now(),
    });
    setNoteTerm('');
    setNoteDef('');
    setAddingNote(false);
  };

  const handleDeleteMemory = (memId: string) => {
    onUpdateProject({
      ...project,
      memory: project.memory.filter((m) => m.id !== memId),
      updatedAt: Date.now(),
    });
  };

  const handleSpeakMessage = (msg: ChatMessage) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = msg.content.replace(/[#*`_>-]/g, ' ');
    const utter = new SpeechSynthesisUtterance(plain);
    utter.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className={`workspace-layout ${memoryOpen ? '' : 'memory-collapsed'}`}>
      {/* Left Project Memory Bank Rail (Google Flow Ingredients Style) */}
      {memoryOpen && (
        <aside className="memory-rail" id="project-memory-rail">
          <div className="memory-rail-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Brain size={16} style={{ color: 'var(--accent-primary)' }} />
                <h2 style={{ fontSize: 14.5 }}>{t(lang, 'memoryBankTitle')}</h2>
                <span className="chip chip-accent">{project.memory.length}</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  id="btn-add-manual-memory"
                  className="btn btn-secondary"
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setAddingNote((v) => !v)}
                >
                  <Plus size={13} />
                  <span>{t(lang, 'addManualMemoryBtn')}</span>
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  style={{ width: 28, height: 28 }}
                  onClick={() => setMemoryOpen(false)}
                  title="Collapse Memory"
                >
                  <PanelLeftClose size={14} />
                </button>
              </div>
            </div>
            <p style={{ fontSize: 12, color: 'var(--ink-tertiary)' }}>{t(lang, 'memoryBankSub')}</p>

            {addingNote && (
              <form
                onSubmit={handleAddManualMemory}
                style={{
                  marginTop: 8,
                  padding: 10,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <input
                  id="input-manual-term"
                  className="input-text"
                  style={{ padding: '8px 10px', fontSize: 13 }}
                  placeholder={t(lang, 'manualTermPlaceholder')}
                  value={noteTerm}
                  onChange={(e) => setNoteTerm(e.target.value)}
                  required
                />
                <textarea
                  id="input-manual-def"
                  className="input-textarea"
                  style={{ minHeight: 62, padding: '8px 10px', fontSize: 12.5 }}
                  placeholder={t(lang, 'manualDefPlaceholder')}
                  value={noteDef}
                  onChange={(e) => setNoteDef(e.target.value)}
                  required
                />
                <button type="submit" id="btn-save-manual-memory" className="btn btn-primary" style={{ padding: '7px 12px' }}>
                  <BookmarkPlus size={14} />
                  <span>{t(lang, 'saveMemoryBtn')}</span>
                </button>
              </form>
            )}
          </div>

          <div className="memory-list">
            {project.memory.length === 0 ? (
              <div
                style={{
                  padding: '24px 12px',
                  textAlign: 'center',
                  color: 'var(--ink-tertiary)',
                  fontSize: 12.5,
                  lineHeight: 1.6,
                }}
              >
                {t(lang, 'memoryEmpty')}
              </div>
            ) : (
              project.memory.map((item) => (
                <div key={item.id} className="memory-item-card">
                  <div className="memory-item-top">
                    <span className="memory-term">{item.term}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMemory(item.id)}
                      style={{ color: 'var(--ink-tertiary)', padding: 2 }}
                      aria-label="Remove memory"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p className="memory-def">{item.definition}</p>
                  <span style={{ fontSize: 10.5, color: 'var(--accent-warm)', fontWeight: 600 }}>
                    {item.category.toUpperCase()} · {item.topic}
                  </span>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Main Chat Canvas */}
      <section className="learn-pane" id="learn-chat-pane">
        {!memoryOpen && (
          <div style={{ position: 'absolute', top: 14, left: 16, zIndex: 15 }}>
            <button
              type="button"
              id="btn-expand-memory-rail"
              className="btn btn-secondary"
              onClick={() => setMemoryOpen(true)}
            >
              <PanelLeftOpen size={15} />
              <span>
                {t(lang, 'memoryBankTitle')} ({project.memory.length})
              </span>
            </button>
          </div>
        )}

        <div className="chat-scroll">
          {project.messages.length === 0 && !streamingReply ? (
            <div className="chat-empty-state">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {project.topics.map((tp) => (
                    <span key={tp} className="chip chip-accent">
                      {tp}
                    </span>
                  ))}
                </div>
                <h1 style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2.1rem)', marginTop: 4 }}>
                  {t(lang, 'chatWelcomeTitle')}
                </h1>
                <p style={{ color: 'var(--ink-secondary)', maxWidth: 620 }}>
                  {t(lang, 'chatWelcomeSub')}
                </p>
              </div>

              <div className="prompt-suggestions">
                {starterPrompts.map((sp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    id={`starter-prompt-${idx}`}
                    className="suggestion-tile"
                    onClick={() => handleSend(sp)}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {project.messages.map((msg) => (
                <div key={msg.id} className={`msg-row ${msg.role}`}>
                  <div className="msg-bubble">
                    {msg.role === 'assistant' ? renderFormattedMessage(msg.content) : msg.content}
                  </div>
                  {msg.role === 'assistant' && (
                    <div className="msg-meta">
                      <span>{msg.engineUsed || 'Local AI'}</span>
                      {msg.extractedMemoryIds && msg.extractedMemoryIds.length > 0 && (
                        <span className="chip chip-sage" style={{ padding: '2px 8px', fontSize: 11 }}>
                          <Sparkles size={11} />+{msg.extractedMemoryIds.length} {t(lang, 'memorySavedToast')}
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: '2px 8px', fontSize: 11.5 }}
                        onClick={() => handleSpeakMessage(msg)}
                      >
                        {speakingMsgId === msg.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                        <span>{speakingMsgId === msg.id ? t(lang, 'stopAudioBtn') : t(lang, 'listenBtn')}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {streamingReply !== null && (
                <div className="msg-row assistant">
                  <div className="msg-bubble">
                    {streamingReply
                      ? renderFormattedMessage(streamingReply)
                      : lang === 'vi'
                      ? 'AI cục bộ đang suy nghĩ...'
                      : 'Local AI is thinking...'}
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Google Flow Floating Bottom Prompt Dock */}
        <form
          className="flow-prompt-dock"
          id="learn-chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <textarea
            id="input-learn-chat"
            className="flow-prompt-input"
            rows={1}
            placeholder={t(lang, 'chatInputPlaceholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button
            type="submit"
            id="btn-send-learn-chat"
            className="btn btn-primary"
            disabled={!input.trim() || isGenerating}
          >
            <Send size={15} />
            <span>{t(lang, 'sendBtn')}</span>
          </button>
        </form>
      </section>
    </div>
  );
};
