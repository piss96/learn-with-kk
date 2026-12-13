import { useState } from 'react';
import { Columns3, Download, Minus, Plus, Rows3, Sigma } from 'lucide-react';
import { t } from '../../i18n/strings';
import { colIndexToLetter, evaluateCellDisplay } from '../../services/officeFileService';
import type { Language, OfficeDocument } from '../../types/app';

interface SheetGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
  onExport: () => void;
}

export function SheetGuiEditor({ doc, lang, onChange, onExport }: SheetGuiEditorProps) {
  const copy = t(lang);
  const rows = doc.sheet?.rows && doc.sheet.rows.length > 0 ? doc.sheet.rows : [['', '', ''], ['', '', '']];
  const sheetName = doc.sheet?.sheetName || 'Sheet1';
  const colCount = Math.max(1, ...rows.map((r) => r.length));

  const [active, setActive] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const safeR = Math.min(active.r, rows.length - 1);
  const safeC = Math.min(active.c, colCount - 1);
  const activeValue = rows[safeR]?.[safeC] ?? '';
  const activeRef = `${colIndexToLetter(safeC)}${safeR + 1}`;

  const updateSheet = (nextRows: string[][], nextSheetName = sheetName) => {
    onChange({
      ...doc,
      sheet: { sheetName: nextSheetName, rows: nextRows },
      updatedAt: Date.now(),
    });
  };

  const setCell = (r: number, c: number, value: string) => {
    const next = rows.map((row, rIdx) => {
      const padded = [...row];
      while (padded.length < colCount) padded.push('');
      if (rIdx === r) padded[c] = value;
      return padded;
    });
    updateSheet(next);
  };

  const addRow = () => {
    updateSheet([...rows, Array.from({ length: colCount }, () => '')]);
  };

  const removeLastRow = () => {
    if (rows.length <= 2) return;
    updateSheet(rows.slice(0, -1));
  };

  const addColumn = () => {
    updateSheet(rows.map((row) => [...row, '']));
  };

  const removeLastColumn = () => {
    if (colCount <= 2) return;
    updateSheet(rows.map((row) => row.slice(0, -1)));
  };

  const insertSumFormula = () => {
    if (safeR < 1) return;
    const colLetter = colIndexToLetter(safeC);
    const startRow = safeR > 1 ? 2 : 1;
    setCell(safeR, safeC, `=SUM(${colLetter}${startRow}:${colLetter}${safeR})`);
  };

  return (
    <div id="sheet-gui-editor" className="office-gui-window">
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge xlsx">Excel GUI</span>
          <input
            id="sheet-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            aria-label="Spreadsheet title"
          />
        </div>
        <button id="sheet-export-btn" type="button" className="btn btn-primary btn-sm" onClick={onExport}>
          <Download size={14} />
          <span>{copy.exportBtn} .xlsx</span>
        </button>
      </div>

      <div className="office-ribbon" role="toolbar" aria-label="Spreadsheet tools">
        <input
          id="sheet-name-input"
          type="text"
          className="glass-input"
          style={{ width: 130, padding: '5px 10px', fontSize: '0.78rem' }}
          value={sheetName}
          onChange={(e) => updateSheet(rows, e.target.value)}
          aria-label="Sheet name"
        />
        <span className="ribbon-sep" />
        <button id="sheet-add-row-btn" type="button" className="ribbon-btn" onClick={addRow}>
          <Plus size={13} />
          <Rows3 size={13} />
          <span>{lang === 'vi' ? 'Thêm dòng' : 'Row'}</span>
        </button>
        <button id="sheet-del-row-btn" type="button" className="ribbon-btn" onClick={removeLastRow} disabled={rows.length <= 2}>
          <Minus size={13} />
          <span>{lang === 'vi' ? 'Bớt dòng' : 'Row'}</span>
        </button>
        <span className="ribbon-sep" />
        <button id="sheet-add-col-btn" type="button" className="ribbon-btn" onClick={addColumn}>
          <Plus size={13} />
          <Columns3 size={13} />
          <span>{lang === 'vi' ? 'Thêm cột' : 'Col'}</span>
        </button>
        <button id="sheet-del-col-btn" type="button" className="ribbon-btn" onClick={removeLastColumn} disabled={colCount <= 2}>
          <Minus size={13} />
          <span>{lang === 'vi' ? 'Bớt cột' : 'Col'}</span>
        </button>
        <span className="ribbon-sep" />
        <button
          id="sheet-insert-sum-btn"
          type="button"
          className="ribbon-btn"
          onClick={insertSumFormula}
          disabled={safeR < 1}
          title="Insert =SUM formula for column above"
        >
          <Sigma size={14} />
          <span>=SUM</span>
        </button>
      </div>

      <div className="sheet-formula-bar">
        <span className="sheet-cell-ref">{activeRef}</span>
        <span className="sheet-fx-tag">fx</span>
        <input
          id="sheet-formula-input"
          type="text"
          className="glass-input"
          style={{ padding: '6px 10px', fontSize: '0.84rem', fontFamily: 'var(--font-mono)' }}
          value={activeValue}
          onChange={(e) => setCell(safeR, safeC, e.target.value)}
          placeholder={lang === 'vi' ? 'Nhập giá trị hoặc công thức (VD: =SUM(B2:B4))' : 'Enter value or formula (e.g. =SUM(B2:B4))'}
        />
      </div>

      <div className="sheet-grid-scroll">
        <table className="sheet-table">
          <thead>
            <tr>
              <th className="sheet-row-header">#</th>
              {Array.from({ length: colCount }, (_, c) => (
                <th key={`col-${c}`}>{colIndexToLetter(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={`row-${rIdx}`}>
                <th className="sheet-row-header">{rIdx + 1}</th>
                {Array.from({ length: colCount }, (_, cIdx) => {
                  const isCellActive = rIdx === safeR && cIdx === safeC;
                  const raw = row[cIdx] ?? '';
                  const display = evaluateCellDisplay(raw, rows);
                  return (
                    <td
                      key={`cell-${rIdx}-${cIdx}`}
                      className={isCellActive ? 'active-cell' : ''}
                      onClick={() => setActive({ r: rIdx, c: cIdx })}
                    >
                      {isCellActive ? (
                        <input
                          id={`sheet-cell-${rIdx}-${cIdx}`}
                          type="text"
                          className="sheet-cell-input"
                          value={raw}
                          onChange={(e) => setCell(rIdx, cIdx, e.target.value)}
                        />
                      ) : (
                        <div className="sheet-cell-display" title={raw}>
                          {display}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
