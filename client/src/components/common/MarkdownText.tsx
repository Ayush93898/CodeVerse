import React from 'react';

interface MarkdownTextProps {
  text: string;
  className?: string;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeIncompleteInlineMarkdown(line: string): string {
  let sanitized = line;
  // If an odd number of ** markers exists, strip the trailing unclosed **
  const boldMarkers = sanitized.match(/\*\*/g);
  if (boldMarkers && boldMarkers.length % 2 === 1) {
    sanitized = sanitized.replace(/\*\*([^*]*)$/, '$1');
  }
  // If an odd number of backticks exists, strip the trailing unclosed `
  const backticks = sanitized.match(/`/g);
  if (backticks && backticks.length % 2 === 1) {
    sanitized = sanitized.replace(/`([^`]*)$/, '$1');
  }
  return sanitized;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const safeLine = sanitizeIncompleteInlineMarkdown(line);
  // Split on **bold**, *italic*, `code`, and [label](url) safely without HTML injection
  const parts = safeLine.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-on-surface break-words">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={`${keyPrefix}-i-${idx}`} className="italic text-on-surface break-words">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="px-1.5 py-0.5 rounded bg-surface-secondary border border-outline font-mono text-[11px] text-secondary break-words [overflow-wrap:anywhere]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeHttpUrl(href)) {
        return (
          <a
            key={`${keyPrefix}-a-${idx}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-secondary underline hover:text-on-surface"
          >
            {label}
          </a>
        );
      }
      return <React.Fragment key={`${keyPrefix}-lt-${idx}`}>{label}</React.Fragment>;
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function renderCellContent(cell: string, keyPrefix: string): React.ReactNode {
  const segments = cell.split(/<br\s*\/?>/gi);
  if (segments.length === 1) {
    return renderInline(segments[0].trim(), keyPrefix);
  }
  return (
    <div className="flex flex-col gap-0.5">
      {segments.map((seg, i) => (
        <span key={`${keyPrefix}-br-${i}`}>{renderInline(seg.trim(), `${keyPrefix}-br-${i}`)}</span>
      ))}
    </div>
  );
}

function splitTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(row: string): boolean {
  const trimmed = row.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

type Block =
  | { type: 'code'; language: string; code: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul'; text: string }
  | { type: 'ol'; num: string; text: string }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string }
  | { type: 'spacer' };

function parseBlocks(text: string): Block[] {
  const lines = text.split(/\r?\n/);
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // 1. Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i++;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // 2. Markdown table (header row + separator row)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (!trimmed) {
      blocks.push({ type: 'spacer' });
      i++;
      continue;
    }

    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i++;
      continue;
    }

    if (/^[-•*]\s+/.test(trimmed)) {
      blocks.push({ type: 'ul', text: trimmed.replace(/^[-•*]\s+/, '') });
      i++;
      continue;
    }

    const olMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      blocks.push({ type: 'ol', num: olMatch[1], text: olMatch[2] });
      i++;
      continue;
    }

    blocks.push({ type: 'paragraph', text: trimmed });
    i++;
  }

  return blocks;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({ text, className = '' }) => {
  const blocks = parseBlocks(text);

  return (
    <div className={`flex flex-col gap-1.5 min-w-0 ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'spacer') {
          return <div key={`sp-${idx}`} className="h-1" />;
        }

        if (block.type === 'hr') {
          return <hr key={`hr-${idx}`} className="border-outline my-1" />;
        }

        if (block.type === 'code') {
          return (
            <div
              key={`code-${idx}`}
              className="my-1 rounded-md border border-outline bg-surface overflow-hidden"
            >
              {block.language && (
                <div className="px-gutter-sm py-1 border-b border-outline bg-surface-secondary font-mono text-[10px] text-secondary uppercase tracking-wider">
                  {block.language}
                </div>
              )}
              <pre className="p-gutter-sm overflow-x-auto font-mono text-[11px] leading-relaxed text-on-surface whitespace-pre">
                <code>{block.code}</code>
              </pre>
            </div>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={`tbl-${idx}`}
              className="my-2 w-full overflow-x-auto rounded-lg border border-outline bg-surface"
            >
              <table className="w-full min-w-[440px] text-left border-collapse text-[12px]">
                <thead className="bg-surface-secondary border-b border-outline">
                  <tr>
                    {block.headers.map((h, hi) => (
                      <th
                        key={`th-${idx}-${hi}`}
                        className="px-3 py-2 font-title text-[11px] font-semibold text-on-surface whitespace-nowrap"
                      >
                        {renderInline(h, `th-${idx}-${hi}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/60">
                  {block.rows.map((row, ri) => (
                    <tr key={`tr-${idx}-${ri}`} className="align-top">
                      {block.headers.map((_, ci) => (
                        <td
                          key={`td-${idx}-${ri}-${ci}`}
                          className={`px-3 py-2 text-on-surface-secondary leading-relaxed ${
                            ci === 0 ? 'whitespace-nowrap font-medium text-on-surface' : ''
                          }`}
                        >
                          {renderCellContent(row[ci] || '', `td-${idx}-${ri}-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'heading') {
          return (
            <p key={`h-${idx}`} className="font-title text-title-md text-on-surface pt-1">
              {renderInline(block.text, `h-${idx}`)}
            </p>
          );
        }

        if (block.type === 'ul') {
          return (
            <div key={`ul-${idx}`} className="flex items-start gap-2.5 pl-0.5 py-0.5 leading-relaxed">
              <span className="text-secondary mt-1.5 w-1.5 h-1.5 rounded-full bg-secondary shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0 break-words">{renderInline(block.text, `ul-${idx}`)}</span>
            </div>
          );
        }

        if (block.type === 'ol') {
          return (
            <div key={`ol-${idx}`} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-[11px] text-secondary shrink-0">
                {block.num}.
              </span>
              <span className="flex-1 min-w-0">{renderInline(block.text, `ol-${idx}`)}</span>
            </div>
          );
        }

        return (
          <p key={`p-${idx}`} className="min-w-0">
            {renderInline(block.text, `p-${idx}`)}
          </p>
        );
      })}
    </div>
  );
};
