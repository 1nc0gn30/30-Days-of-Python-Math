import React from 'react';
import Editor from 'react-simple-code-editor';
import Prism from 'prismjs';
import 'prismjs/components/prism-python';
import 'prismjs/themes/prism-twilight.css';

interface CodeEditorProps {
  code: string;
  onChange: (code: string) => void;
}

const QUICK_KEYS: { label: string; insert: string; cursorOffset?: number }[] = [
  { label: 'Tab', insert: '    ' },
  { label: 'def', insert: 'def fn(x):\n    ', cursorOffset: 9 },
  { label: 'for', insert: 'for i in range():\n    ', cursorOffset: 15 },
  { label: 'return', insert: 'return ' },
  { label: 'print()', insert: 'print()', cursorOffset: 6 },
  { label: 'math.', insert: 'math.' },
  { label: '**', insert: '**' },
  { label: '()', insert: '()', cursorOffset: 1 },
  { label: '[]', insert: '[]', cursorOffset: 1 },
  { label: ':', insert: ':' },
];

export function CodeEditor({ code, onChange }: CodeEditorProps) {
  const lineCount = Math.max(8, code.split('\n').length);

  const handleInsert = (snippet: string, cursorOffset?: number) => {
    const el = document.getElementById('python-math-editor') as HTMLTextAreaElement | null;
    const start = el ? el.selectionStart : code.length;
    const end = el ? el.selectionEnd : code.length;
    const next = code.slice(0, start) + snippet + code.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + (cursorOffset ?? snippet.length);
      el.selectionStart = el.selectionEnd = pos;
    });
  };

  return (
    <div className="rounded-lg overflow-hidden border border-white/15 bg-[#090C12] flex flex-col">
      {/* Touch-friendly Mobile Quick-Insert Coding Bar */}
      <div
        role="toolbar"
        aria-label="Python Math quick-insert keys"
        style={{ scrollbarWidth: 'none' }}
        className="flex items-center gap-1.5 px-2.5 py-2 bg-[#0D121C] border-b border-white/10 overflow-x-auto [&::-webkit-scrollbar]:hidden"
      >
        <span className="text-[10px] font-mono uppercase tracking-wider text-white/75 shrink-0 mr-0.5">
          Keys
        </span>
        {QUICK_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleInsert(item.insert, item.cursorOffset)}
            className="shrink-0 min-h-[36px] min-w-[38px] px-2.5 rounded-md bg-white/[0.06] hover:bg-white/15 active:bg-[#F27D26] active:text-[#07090D] border border-white/10 font-mono text-xs font-semibold text-white/90 transition-colors"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex min-w-0">
        <div
          aria-hidden="true"
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 13,
            lineHeight: '1.6',
            paddingTop: 16,
            paddingBottom: 16
          }}
          className="select-none px-2.5 text-right text-white/25 bg-[#0B0F17] border-r border-white/10 shrink-0"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i + 1}>{i + 1}</div>
          ))}
        </div>
        <div className="flex-1 min-w-0 overflow-x-auto">
          <label htmlFor="python-math-editor" className="sr-only">
            Python math code editor
          </label>
          <Editor
            value={code}
            onValueChange={onChange}
            highlight={src => Prism.highlight(src, Prism.languages.python, 'python')}
            padding={16}
            textareaId="python-math-editor"
            aria-label="Python math code editor"
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 13,
              lineHeight: '1.6',
              minHeight: '220px'
            }}
            className="editor-input outline-none focus:outline-none text-[#E8E6E1]"
          />
        </div>
      </div>
    </div>
  );
}
