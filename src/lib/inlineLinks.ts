export type InlineTextSegment =
  | {
      type: 'text';
      value: string;
    }
  | {
      type: 'link';
      label: string;
      href: string;
      external: boolean;
    };

const INLINE_LINK_RE = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

function isSafeHref(href: string): boolean {
  return (
    href.startsWith('https://') ||
    href.startsWith('http://') ||
    href.startsWith('mailto:') ||
    href.startsWith('/')
  );
}

export function parseInlineLinks(text: string): InlineTextSegment[] {
  const segments: InlineTextSegment[] = [];
  let lastIndex = 0;

  INLINE_LINK_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_LINK_RE.exec(text)) !== null) {
    const [fullMatch, label, href] = match;
    if (!isSafeHref(href)) continue;

    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: text.slice(lastIndex, match.index),
      });
    }

    segments.push({
      type: 'link',
      label,
      href,
      external: href.startsWith('https://') || href.startsWith('http://'),
    });
    lastIndex = match.index + fullMatch.length;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      value: text.slice(lastIndex),
    });
  }

  return segments.length > 0 ? segments : [{ type: 'text', value: text }];
}

export function stripInlineLinks(text: string): string {
  return text.replace(INLINE_LINK_RE, (fullMatch, label: string, href: string) =>
    isSafeHref(href) ? label : fullMatch
  );
}
