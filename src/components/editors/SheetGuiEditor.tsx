import { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpZA,
  BarChart3,
  Bold,
  Columns3,
  Download,
  Italic,
  Minus,
  Plus,
  Redo2,
  Rows3,
  Sigma,
  Undo2,
  X,
} from 'lucide-react';
import { t } from '../../i18n/strings';
import { colIndexToLetter, evaluateCellDisplay } from '../../services/officeFileService';
import { ensureSheetTabs, SHEET_PALETTES, SHEET_THEME_LIST } from '../../services/officeThemes';
import type {
  CellNumFormat,
  CellStyle,
  Language,
  OfficeDocument,
  SheetData,
  SheetKpi,
  SheetTab,
  SheetThemeId,
} from '../../types/app';

interface SheetGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
  onExport: () => void;
}

const CELL_BG_SWATCHES = ['', '#16653E', '#1E4C9A', '#FEF3C7', '#DCFCE7', '#DBEAFE', '#FCE7F3'];

export function SheetGuiEditor({ doc, lang, onChange, onExport }: SheetGuiEditorProps) {
  const copy = t(lang);
  const isVi = lang === 'vi';
  const { tabs, activeTab, theme } = ensureSheetTabs(doc.sheet);
  const palette = SHEET_PALETTES[theme];

  const rows = activeTab.rows && activeTab.rows.length > 0 ? activeTab.rows : [['', '', ''], ['', '', '']];
  const styles = activeTab.styles || {};
  const kpis = activeTab.kpis || [];
  const colCount = Math.max(1, ...rows.map((r) => r.length));

  const [active, setActive] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [showChart, setShowChart] = useState(true);
  const [undoStack, setUndoStack] = useState<SheetData[]>([]);
  const [redoStack, setRedoStack] = useState<SheetData[]>([]);

  const safeR = Math.min(active.r, rows.length - 1);
  const safeC = Math.min(active.c, colCount - 1);
  const activeKey = `${safeR}:${safeC}`;
  const activeValue = rows[safeR]?.[safeC] ?? '';
  const activeStyle = styles[activeKey] || {};
  const activeRef = `${colIndexToLetter(safeC)}${safeR + 1}`;

  const commitSheet = (nextTabs: SheetTab[], nextActiveTabId = activeTab.id, nextTheme = theme, recordUndo = true) => {
    if (recordUndo && doc.sheet) {
      setUndoStack((prev) => [...prev.slice(-24), doc.sheet!]);
      setRedoStack([]);
    }
    const current = nextTabs.find((tb) => tb.id === nextActiveTabId) || nextTabs[0];
    const nextSheet: SheetData = {
      ...(doc.sheet || {}),
      sheetName: current.name,
      rows: current.rows,
      styles: current.styles,
      kpis: current.kpis,
      chartTitle: current.chartTitle,
      chartLabelCol: current.chartLabelCol,
      chartValueCol: current.chartValueCol,
      theme: nextTheme,
      tabs: nextTabs,
      activeTabId: current.id,
    };
    onChange({
      ...doc,
      sheet: nextSheet,
      updatedAt: Date.now(),
    });
  };

  const updateActiveTab = (patch: Partial<SheetTab>, recordUndo = true) => {
    const nextTabs = tabs.map((tb) => (tb.id === activeTab.id ? { ...tb, ...patch } : tb));
    commitSheet(nextTabs, activeTab.id, theme, recordUndo);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    if (doc.sheet) setRedoStack((r) => [...r, doc.sheet!]);
    onChange({ ...doc, sheet: prev, updatedAt: Date.now() });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    if (doc.sheet) setUndoStack((u) => [...u, doc.sheet!]);
    onChange({ ...doc, sheet: next, updatedAt: Date.now() });
  };

  const setCell = (r: number, c: number, value: string, recordUndo = false) => {
    const nextRows = rows.map((row, rIdx) => {
      const padded = [...row];
      while (padded.length < colCount) padded.push('');
      if (rIdx === r) padded[c] = value;
      return padded;
    });
    updateActiveTab({ rows: nextRows }, recordUndo);
  };

  const updateCellStyle = (patch: Partial<CellStyle>) => {
    const nextStyles: Record<string, CellStyle> = {
      ...styles,
      [activeKey]: { ...activeStyle, ...patch },
    };
    updateActiveTab({ styles: nextStyles }, true);
  };

  const applyFormatToColumn = (numFormat: CellNumFormat) => {
    const nextStyles: Record<string, CellStyle> = { ...styles };
    for (let r = 1; r < rows.length; r++) {
      const k = `${r}:${safeC}`;
      nextStyles[k] = {
        ...(nextStyles[k] || {}),
        numFormat,
        align: numFormat === 'auto' ? nextStyles[k]?.align : 'right',
      };
    }
    updateActiveTab({ styles: nextStyles }, true);
  };

  const addRow = () => {
    updateActiveTab({ rows: [...rows, Array.from({ length: colCount }, () => '')] }, true);
  };

  const removeLastRow = () => {
    if (rows.length <= 2) return;
    updateActiveTab({ rows: rows.slice(0, -1) }, true);
  };

  const addColumn = () => {
    updateActiveTab({ rows: rows.map((row) => [...row, '']) }, true);
  };

  const removeLastColumn = () => {
    if (colCount <= 2) return;
    updateActiveTab({ rows: rows.map((row) => row.slice(0, -1)) }, true);
  };

  const insertAggregateFormula = (fn: 'SUM' | 'AVERAGE') => {
    if (safeR < 1) return;
    const colLetter = colIndexToLetter(safeC);
    const startRow = safeR > 1 ? 2 : 1;
    setCell(safeR, safeC, `=${fn}(${colLetter}${startRow}:${colLetter}${safeR})`, true);
  };

  const sortByActiveColumn = (asc: boolean) => {
    if (rows.length <= 2) return;
    const header = rows[0];
    const lastRow = rows[rows.length - 1];
    const hasTotalRow = /^(total|tổng|tong|sum|grand total)/i.test((lastRow[0] || '').trim());
    const body = hasTotalRow ? rows.slice(1, -1) : rows.slice(1);
    const sorted = [...body].sort((a, b) => {
      const va = evaluateCellDisplay(a[safeC] || '', rows);
      const vb = evaluateCellDisplay(b[safeC] || '', rows);
      const na = Number(va.replace(/[$,₫%\s,]/g, ''));
      const nb = Number(vb.replace(/[$,₫%\s,]/g, ''));
      if (Number.isFinite(na) && Number.isFinite(nb) && va !== '' && vb !== '') {
        return asc ? na - nb : nb - na;
      }
      return asc ? va.localeCompare(vb) : vb.localeCompare(va);
    });
    updateActiveTab({ rows: hasTotalRow ? [header, ...sorted, lastRow] : [header, ...sorted] }, true);
  };

  const addSheetTab = () => {
    const newId = `tab_${crypto.randomUUID().slice(0, 6)}`;
    const newTab: SheetTab = {
      id: newId,
      name: `Sheet${tabs.length + 1}`,
      rows: [
        [isVi ? 'Hạng mục' : 'Item', isVi ? 'Giá trị' : 'Value', isVi ? 'Ghi chú' : 'Notes'],
        ['', '', ''],
        ['', '', ''],
      ],
      styles: { '0:0': { bold: true }, '0:1': { bold: true }, '0:2': { bold: true } },
    };
    commitSheet([...tabs, newTab], newId, theme, true);
    setActive({ r: 0, c: 0 });
  };

  const removeSheetTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    const remaining = tabs.filter((tb) => tb.id !== tabId);
    const nextActiveId = activeTab.id === tabId ? remaining[0].id : activeTab.id;
    commitSheet(remaining, nextActiveId, theme, true);
  };

  const addKpiCard = () => {
    const colLetter = colIndexToLetter(Math.max(1, safeC));
    const endRow = Math.max(2, rows.length - 1);
    const nextKpi: SheetKpi = {
      label: isVi ? `Tổng cột ${colLetter}` : `Sum (${colLetter})`,
      formula: `=SUM(${colLetter}2:${colLetter}${endRow})`,
      format: activeStyle.numFormat || 'number',
    };
    updateActiveTab({ kpis: [...kpis, nextKpi] }, true);
  };

  /* -------------------- Live Chart Data Computation -------------------- */
  const numericCols: number[] = [];
  for (let c = 0; c < colCount; c++) {
    let numHits = 0;
    for (let r = 1; r < rows.length; r++) {
      const val = evaluateCellDisplay(rows[r]?.[c] || '', rows);
      const n = Number(val.replace(/[$,₫%\s,]/g, ''));
      if (val.trim() !== '' && Number.isFinite(n)) numHits++;
    }
    if (numHits >= 2) numericCols.push(c);
  }

  const chartLabelCol = Math.min(activeTab.chartLabelCol ?? 0, colCount - 1);
  const chartValueCol =
    activeTab.chartValueCol !== undefined && activeTab.chartValueCol < colCount
      ? activeTab.chartValueCol
      : numericCols[numericCols.length - 1] ?? Math.min(1, colCount - 1);

  const chartBars: Array<{ label: string; value: number; formatted: string }> = [];
  for (let r = 1; r < rows.length && chartBars.length < 10; r++) {
    const label = (rows[r]?.[chartLabelCol] || '').trim();
    if (!label || /^(total|tổng|tong|sum|grand total|trung bình)/i.test(label)) continue;
    const raw = rows[r]?.[chartValueCol] || '';
    const evalStr = evaluateCellDisplay(raw, rows);
    const num = Number(evalStr.replace(/[$,₫%\s,]/g, ''));
    if (!Number.isFinite(num) || num <= 0) continue;
    const fmt = styles[`${r}:${chartValueCol}`]?.numFormat;
    chartBars.push({
      label: label.slice(0, 22),
      value: num,
      formatted: evaluateCellDisplay(raw, rows, fmt || 'number'),
    });
  }

  const maxChartVal = Math.max(1, ...chartBars.map((b) => b.value));

  return (
    <div id="sheet-gui-editor" className="office-gui-window canva-studio-window">
      {/* Titlebar */}
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge xlsx">Excel Studio</span>
          <input
            id="sheet-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            aria-label="Spreadsheet title"
          />
          <span className="studio-meta-chip">
            {rows.length}×{colCount}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button id="sheet-undo-btn" type="button" className="ribbon-btn" onClick={handleUndo} disabled={undoStack.length === 0} title="Undo">
            <Undo2 size={14} />
          </button>
          <button id="sheet-redo-btn" type="button" className="ribbon-btn" onClick={handleRedo} disabled={redoStack.length === 0} title="Redo">
            <Redo2 size={14} />
          </button>
          <button
            id="sheet-toggle-chart-btn"
            type="button"
            className={`ribbon-btn ${showChart ? 'active' : ''}`}
            onClick={() => setShowChart((v) => !v)}
          >
            <BarChart3 size={14} />
            <span>{isVi ? 'Biểu đồ' : 'Chart'}</span>
          </button>
          <button id="sheet-export-btn" type="button" className="btn btn-primary btn-sm" onClick={onExport}>
            <Download size={14} />
            <span>{copy.exportBtn} .xlsx</span>
          </button>
        </div>
      </div>

      {/* Formatting & Structure Ribbon */}
      <div className="office-ribbon canva-context-ribbon" role="toolbar" aria-label="Spreadsheet tools">
        {/* Theme Swatches */}
        <div className="sheet-theme-swatches" aria-label="Table color theme">
          {SHEET_THEME_LIST.map((th) => (
            <button
              key={th.id}
              id={`sheet-theme-${th.id}`}
              type="button"
              className={`canva-color-dot ${theme === th.id ? 'active' : ''}`}
              style={{ background: th.headerBg }}
              title={isVi ? th.nameVi : th.name}
              onClick={() => commitSheet(tabs, activeTab.id, th.id as SheetThemeId, true)}
            />
          ))}
        </div>
        <span className="ribbon-sep" />

        {/* Cell Typography & Format */}
        <button
          id="sheet-bold-btn"
          type="button"
          className={`ribbon-btn compact ${activeStyle.bold ? 'active' : ''}`}
          onClick={() => updateCellStyle({ bold: !activeStyle.bold })}
          title="Bold"
        >
          <Bold size={13} />
        </button>
        <button
          id="sheet-italic-btn"
          type="button"
          className={`ribbon-btn compact ${activeStyle.italic ? 'active' : ''}`}
          onClick={() => updateCellStyle({ italic: !activeStyle.italic })}
          title="Italic"
        >
          <Italic size={13} />
        </button>
        <button
          id="sheet-align-left"
          type="button"
          className={`ribbon-btn compact ${(activeStyle.align || 'left') === 'left' ? 'active' : ''}`}
          onClick={() => updateCellStyle({ align: 'left' })}
        >
          <AlignLeft size={13} />
        </button>
        <button
          id="sheet-align-center"
          type="button"
          className={`ribbon-btn compact ${activeStyle.align === 'center' ? 'active' : ''}`}
          onClick={() => updateCellStyle({ align: 'center' })}
        >
          <AlignCenter size={13} />
        </button>
        <button
          id="sheet-align-right"
          type="button"
          className={`ribbon-btn compact ${activeStyle.align === 'right' ? 'active' : ''}`}
          onClick={() => updateCellStyle({ align: 'right' })}
        >
          <AlignRight size={13} />
        </button>

        <select
          id="sheet-numfmt-select"
          className="ribbon-select"
          value={activeStyle.numFormat || 'auto'}
          onChange={(e) => applyFormatToColumn(e.target.value as CellNumFormat)}
          title={isVi ? 'Định dạng số cho cột' : 'Column number format'}
        >
          <option value="auto">{isVi ? 'Tự động' : 'Auto'}</option>
          <option value="number">1,234</option>
          <option value="currency_vnd">₫ VND</option>
          <option value="currency_usd">$ USD</option>
          <option value="percent">% Percent</option>
        </select>

        <div className="sheet-theme-swatches" title={isVi ? 'Màu nền ô' : 'Cell highlight'}>
          {CELL_BG_SWATCHES.map((bg, i) => (
            <button
              key={`bg-${i}`}
              type="button"
              className="canva-color-dot mini"
              style={{
                background: bg || 'transparent',
                border: bg ? '1px solid rgba(255,255,255,0.2)' : '1px dashed var(--text-muted)',
              }}
              onClick={() => updateCellStyle({ bgColor: bg || undefined })}
              aria-label={bg ? `Cell color ${bg}` : 'Clear cell color'}
            />
          ))}
        </div>

        <span className="ribbon-sep" />
        <button id="sheet-add-row-btn" type="button" className="ribbon-btn compact" onClick={addRow} title="Add row">
          <Plus size={12} />
          <Rows3 size={13} />
        </button>
        <button id="sheet-del-row-btn" type="button" className="ribbon-btn compact" onClick={removeLastRow} disabled={rows.length <= 2} title="Remove row">
          <Minus size={12} />
        </button>
        <button id="sheet-add-col-btn" type="button" className="ribbon-btn compact" onClick={addColumn} title="Add column">
          <Plus size={12} />
          <Columns3 size={13} />
        </button>
        <button id="sheet-del-col-btn" type="button" className="ribbon-btn compact" onClick={removeLastColumn} disabled={colCount <= 2} title="Remove column">
          <Minus size={12} />
        </button>
        <span className="ribbon-sep" />
        <button id="sheet-insert-sum-btn" type="button" className="ribbon-btn compact" onClick={() => insertAggregateFormula('SUM')} disabled={safeR < 1}>
          <Sigma size={13} />
          <span>SUM</span>
        </button>
        <button id="sheet-insert-avg-btn" type="button" className="ribbon-btn compact" onClick={() => insertAggregateFormula('AVERAGE')} disabled={safeR < 1}>
          <span>AVG</span>
        </button>
        <button id="sheet-sort-asc-btn" type="button" className="ribbon-btn compact" onClick={() => sortByActiveColumn(true)} title="Sort A-Z">
          <ArrowDownAZ size={13} />
        </button>
        <button id="sheet-sort-desc-btn" type="button" className="ribbon-btn compact" onClick={() => sortByActiveColumn(false)} title="Sort Z-A">
          <ArrowUpZA size={13} />
        </button>
      </div>

      {/* Live KPI Summary Cards Strip */}
      <div className="sheet-kpi-strip">
        {kpis.map((kpi, idx) => (
          <div key={`kpi-${idx}`} className="sheet-kpi-card" style={{ borderTopColor: palette.accent }}>
            <div className="sheet-kpi-head">
              <input
                id={`sheet-kpi-label-${idx}`}
                type="text"
                className="sheet-kpi-label-input"
                value={kpi.label}
                onChange={(e) => {
                  const next = kpis.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item));
                  updateActiveTab({ kpis: next }, false);
                }}
              />
              <button
                type="button"
                className="doc-tab-remove"
                onClick={() => updateActiveTab({ kpis: kpis.filter((_, i) => i !== idx) }, true)}
                aria-label="Remove KPI"
              >
                <X size={11} />
              </button>
            </div>
            <div className="sheet-kpi-val" style={{ color: palette.accent }}>
              {evaluateCellDisplay(kpi.formula, rows, kpi.format || 'auto')}
            </div>
            <div className="sheet-kpi-formula">{kpi.formula}</div>
          </div>
        ))}
        <button id="sheet-add-kpi-btn" type="button" className="sheet-kpi-add" onClick={addKpiCard}>
          <Plus size={14} />
          <span>{isVi ? 'Thêm thẻ KPI' : 'Add KPI'}</span>
        </button>
      </div>

      {/* Live Interactive Chart Panel */}
      {showChart && chartBars.length > 0 && (
        <div className="sheet-chart-panel">
          <div className="sheet-chart-head">
            <strong>{activeTab.chartTitle || (isVi ? 'Biểu đồ trực quan theo dữ liệu' : 'Live Visual Breakdown')}</strong>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <select
                id="sheet-chart-value-col"
                className="ribbon-select"
                value={chartValueCol}
                onChange={(e) => updateActiveTab({ chartValueCol: Number(e.target.value) }, false)}
                aria-label="Chart value column"
              >
                {Array.from({ length: colCount }, (_, c) => (
                  <option key={`cv-${c}`} value={c}>
                    {rows[0]?.[c] || colIndexToLetter(c)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="sheet-bars-list">
            {chartBars.map((bar, idx) => (
              <div key={`bar-${idx}`} className="sheet-bar-row">
                <span className="sheet-bar-label" title={bar.label}>{bar.label}</span>
                <div className="sheet-bar-track">
                  <div
                    className="sheet-bar-fill"
                    style={{
                      width: `${Math.max(4, Math.round((bar.value / maxChartVal) * 100))}%`,
                      background: palette.accent,
                    }}
                  />
                </div>
                <span className="sheet-bar-num">{bar.formatted}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Formula Bar */}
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
          placeholder={
            isVi
              ? 'Nhập giá trị hoặc công thức (VD: =SUM(D2:D6), =B2*C2, =IF(D2>500000,"Cao","Thấp"))'
              : 'Enter value or formula (e.g. =SUM(D2:D6), =B2*C2, =IF(D2>100,"High","Low"))'
          }
        />
      </div>

      {/* Themed Spreadsheet Grid */}
      <div className="sheet-grid-scroll">
        <table className="sheet-table styled-sheet">
          <thead>
            <tr>
              <th className="sheet-row-header">#</th>
              {Array.from({ length: colCount }, (_, c) => (
                <th key={`col-${c}`} className={c === safeC ? 'active-col-hdr' : ''}>
                  {colIndexToLetter(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => {
              const isHeaderRow = rIdx === 0;
              const isTotalRow =
                rIdx > 0 && /^(total|tổng|tong|sum|grand total|trung bình)/i.test((row[0] || '').trim());
              return (
                <tr key={`row-${rIdx}`}>
                  <th className="sheet-row-header">{rIdx + 1}</th>
                  {Array.from({ length: colCount }, (_, cIdx) => {
                    const isCellActive = rIdx === safeR && cIdx === safeC;
                    const cellStyle = styles[`${rIdx}:${cIdx}`] || {};
                    const raw = row[cIdx] ?? '';
                    const display = evaluateCellDisplay(raw, rows, cellStyle.numFormat);

                    const tdBg = cellStyle.bgColor
                      ? cellStyle.bgColor
                      : isHeaderRow
                      ? palette.headerBg
                      : isTotalRow
                      ? palette.totalBg
                      : rIdx % 2 === 0
                      ? palette.tintBg
                      : undefined;

                    const tdColor = cellStyle.textColor
                      ? cellStyle.textColor
                      : isHeaderRow
                      ? palette.headerText
                      : cellStyle.bgColor && ['#16653E', '#1E4C9A'].includes(cellStyle.bgColor)
                      ? '#FFFFFF'
                      : undefined;

                    return (
                      <td
                        key={`cell-${rIdx}-${cIdx}`}
                        className={isCellActive ? 'active-cell' : ''}
                        style={{ background: tdBg, color: tdColor }}
                        onClick={() => setActive({ r: rIdx, c: cIdx })}
                      >
                        {isCellActive ? (
                          <input
                            id={`sheet-cell-${rIdx}-${cIdx}`}
                            type="text"
                            className="sheet-cell-input"
                            value={raw}
                            onChange={(e) => setCell(rIdx, cIdx, e.target.value)}
                            style={{
                              color: tdColor || 'var(--text-primary)',
                              fontWeight: isHeaderRow || isTotalRow || cellStyle.bold ? 700 : 400,
                              fontStyle: cellStyle.italic ? 'italic' : 'normal',
                              textAlign: cellStyle.align || 'left',
                            }}
                          />
                        ) : (
                          <div
                            className="sheet-cell-display"
                            title={raw}
                            style={{
                              fontWeight: isHeaderRow || isTotalRow || cellStyle.bold ? 700 : 400,
                              fontStyle: cellStyle.italic ? 'italic' : 'normal',
                              textAlign: cellStyle.align || (raw.startsWith('=') ? 'right' : 'left'),
                            }}
                          >
                            {display}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Multi-Sheet Tabs Footer */}
      <div className="sheet-tabs-footer">
        <div className="sheet-tabs-list">
          {tabs.map((tb) => {
            const isActiveTab = tb.id === activeTab.id;
            return (
              <div key={tb.id} className={`sheet-tab-pill ${isActiveTab ? 'active' : ''}`}>
                {isActiveTab ? (
                  <input
                    id="sheet-name-input"
                    type="text"
                    className="sheet-tab-name-input"
                    value={tb.name}
                    onChange={(e) => updateActiveTab({ name: e.target.value }, false)}
                    aria-label="Active sheet name"
                  />
                ) : (
                  <button
                    id={`sheet-tab-${tb.id}`}
                    type="button"
                    className="sheet-tab-switch-btn"
                    onClick={() => {
                      commitSheet(tabs, tb.id, theme, false);
                      setActive({ r: 0, c: 0 });
                    }}
                  >
                    {tb.name}
                  </button>
                )}
                {tabs.length > 1 && (
                  <button
                    type="button"
                    className="doc-tab-remove"
                    onClick={() => removeSheetTab(tb.id)}
                    aria-label={`Delete sheet ${tb.name}`}
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })}
          <button id="sheet-add-tab-btn" type="button" className="ribbon-btn compact" onClick={addSheetTab} title={isVi ? 'Thêm trang tính' : 'Add sheet tab'}>
            <Plus size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
