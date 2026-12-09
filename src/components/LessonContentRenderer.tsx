import React from 'react';

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\$[^$]+\$)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('$') && token.endsWith('$') && token.length > 2) {
      return (
        <span
          key={idx}
          className="font-mono italic text-[0.95em] text-blue-700 dark:text-blue-300"
        >
          {token.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

interface LessonContentRendererProps {
  content: string;
  large?: boolean;
}

export function LessonContentRenderer({ content, large = false }: LessonContentRendererProps) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`list-${keyPrefix}`}
        className={`space-y-2 pl-5 list-disc marker:text-blue-600 dark:marker:text-blue-400 ${
          large ? 'text-lg leading-relaxed' : 'text-[15px] leading-relaxed'
        } text-slate-700 dark:text-slate-300`}
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineFormatting(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(index);
      blocks.push(
        <h4
          key={`h4-${index}`}
          className={`${
            large ? 'text-xl mt-6 mb-2' : 'text-base mt-4 mb-1.5'
          } font-semibold text-slate-900 dark:text-slate-100`}
        >
          {renderInlineFormatting(line.slice(4))}
        </h4>
      );
      return;
    }

    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushList(index);
      const headingText = line.startsWith('## ') ? line.slice(3) : line.slice(2);
      blocks.push(
        <h3
          key={`h3-${index}`}
          className={`${
            large ? 'text-2xl mt-7 mb-3' : 'text-lg mt-5 mb-2'
          } font-bold text-slate-900 dark:text-slate-100 tracking-tight`}
        >
          {renderInlineFormatting(headingText)}
        </h3>
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
      return;
    }

    flushList(index);
    blocks.push(
      <p
        key={`p-${index}`}
        className={`${
          large ? 'text-lg leading-relaxed' : 'text-[15px] leading-relaxed'
        } text-slate-700 dark:text-slate-300`}
      >
        {renderInlineFormatting(line)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="space-y-3">{blocks}</div>;
}
