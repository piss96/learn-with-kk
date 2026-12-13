import { useEffect, useRef } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  Underline,
  Undo2,
} from 'lucide-react';
import { t } from '../../i18n/strings';
import type { Language, OfficeDocument } from '../../types/app';

interface WordGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
  onExport: () => void;
}

export function WordGuiEditor({ doc, lang, onChange, onExport }: WordGuiEditorProps) {
  const copy = t(lang);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>('');

  const html = doc.word?.html || '<p></p>';

  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;
    if (el.innerHTML !== html && lastHtmlRef.current !== html) {
      el.innerHTML = html;
      lastHtmlRef.current = html;
    }
  }, [doc.id, html]);

  const emitHtml = () => {
    const el = paperRef.current;
    if (!el) return;
    const nextHtml = el.innerHTML;
    lastHtmlRef.current = nextHtml;
    onChange({
      ...doc,
      word: { html: nextHtml },
      updatedAt: Date.now(),
    });
  };

  const runCmd = (command: string, value?: string) => {
    paperRef.current?.focus();
    document.execCommand(command, false, value);
    emitHtml();
  };

  return (
    <div id="word-gui-editor" className="office-gui-window">
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge docx">Word GUI</span>
          <input
            id="word-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            aria-label="Document title"
          />
        </div>
        <button id="word-export-btn" type="button" className="btn btn-primary btn-sm" onClick={onExport}>
          <Download size={14} />
          <span>{copy.exportBtn} .docx</span>
        </button>
      </div>

      <div className="office-ribbon" role="toolbar" aria-label="Word formatting tools">
        <button id="word-h1-btn" type="button" className="ribbon-btn" onClick={() => runCmd('formatBlock', 'H1')} title="Heading 1">
          <Heading1 size={14} />
        </button>
        <button id="word-h2-btn" type="button" className="ribbon-btn" onClick={() => runCmd('formatBlock', 'H2')} title="Heading 2">
          <Heading2 size={14} />
        </button>
        <button id="word-p-btn" type="button" className="ribbon-btn" onClick={() => runCmd('formatBlock', 'P')} title="Paragraph">
          <Pilcrow size={14} />
        </button>
        <span className="ribbon-sep" />
        <button id="word-bold-btn" type="button" className="ribbon-btn" onClick={() => runCmd('bold')} title="Bold">
          <Bold size={14} />
        </button>
        <button id="word-italic-btn" type="button" className="ribbon-btn" onClick={() => runCmd('italic')} title="Italic">
          <Italic size={14} />
        </button>
        <button id="word-underline-btn" type="button" className="ribbon-btn" onClick={() => runCmd('underline')} title="Underline">
          <Underline size={14} />
        </button>
        <span className="ribbon-sep" />
        <button id="word-ul-btn" type="button" className="ribbon-btn" onClick={() => runCmd('insertUnorderedList')} title="Bullet list">
          <List size={14} />
        </button>
        <button id="word-ol-btn" type="button" className="ribbon-btn" onClick={() => runCmd('insertOrderedList')} title="Numbered list">
          <ListOrdered size={14} />
        </button>
        <span className="ribbon-sep" />
        <button id="word-align-left-btn" type="button" className="ribbon-btn" onClick={() => runCmd('justifyLeft')} title="Align left">
          <AlignLeft size={14} />
        </button>
        <button id="word-align-center-btn" type="button" className="ribbon-btn" onClick={() => runCmd('justifyCenter')} title="Align center">
          <AlignCenter size={14} />
        </button>
        <button id="word-align-right-btn" type="button" className="ribbon-btn" onClick={() => runCmd('justifyRight')} title="Align right">
          <AlignRight size={14} />
        </button>
        <span className="ribbon-sep" />
        <button id="word-undo-btn" type="button" className="ribbon-btn" onClick={() => runCmd('undo')} title="Undo">
          <Undo2 size={14} />
        </button>
        <button id="word-redo-btn" type="button" className="ribbon-btn" onClick={() => runCmd('redo')} title="Redo">
          <Redo2 size={14} />
        </button>
      </div>

      <div className="word-well">
        <div
          ref={paperRef}
          id="word-editable-page"
          className="word-paper"
          contentEditable
          suppressContentEditableWarning
          onInput={emitHtml}
          role="textbox"
          aria-multiline="true"
          aria-label="Word document page"
        />
      </div>
    </div>
  );
}
