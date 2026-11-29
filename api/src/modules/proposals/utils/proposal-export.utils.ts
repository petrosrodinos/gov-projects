import * as path from 'path';
import PDFDocument from 'pdfkit';
import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

/** Inline run: plain text with optional bold/italic. */
export interface InlineRun {
    text: string;
    bold?: boolean;
    italic?: boolean;
}

export type ExportBlock =
    | { type: 'h1' | 'h2' | 'h3' | 'p' | 'quote' | 'li'; runs: InlineRun[] }
    | { type: 'hr' };

/** Parses `**bold**` and `_italic_` (same subset the HTML exporter supports). */
export const parseInline = (s: string): InlineRun[] => {
    const runs: InlineRun[] = [];
    const re = /\*\*(.+?)\*\*|_(.+?)_/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
        if (m.index > last) runs.push({ text: s.slice(last, m.index) });
        runs.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], italic: true });
        last = m.index + m[0].length;
    }
    if (last < s.length) runs.push({ text: s.slice(last) });
    return runs;
};

/** Minimal Markdown → blocks (headings, quotes, bullets, rules, paragraphs). */
export const markdownToBlocks = (markdown: string): ExportBlock[] => {
    const blocks: ExportBlock[] = [];
    for (const line of markdown.split('\n')) {
        if (/^# /.test(line)) blocks.push({ type: 'h1', runs: parseInline(line.slice(2)) });
        else if (/^## /.test(line)) blocks.push({ type: 'h2', runs: parseInline(line.slice(3)) });
        else if (/^### /.test(line)) blocks.push({ type: 'h3', runs: parseInline(line.slice(4)) });
        else if (/^> /.test(line)) blocks.push({ type: 'quote', runs: parseInline(line.slice(2)) });
        else if (/^---$/.test(line)) blocks.push({ type: 'hr' });
        else if (/^\s*[-*]\s+/.test(line)) blocks.push({ type: 'li', runs: parseInline(line.replace(/^\s*[-*]\s+/, '')) });
        else if (line.trim()) blocks.push({ type: 'p', runs: parseInline(line) });
    }
    return blocks;
};

const HEADINGS = { h1: HeadingLevel.HEADING_1, h2: HeadingLevel.HEADING_2, h3: HeadingLevel.HEADING_3 } as const;

export const buildDocx = async (title: string, markdown: string): Promise<Buffer> => {
    const toRuns = (runs: InlineRun[], extra: { color?: string } = {}) => runs.map((r) => new TextRun({ text: r.text, bold: r.bold, italics: r.italic, ...extra }));
    const children = markdownToBlocks(markdown).map((b) => {
        switch (b.type) {
            case 'h1':
            case 'h2':
            case 'h3':
                return new Paragraph({ heading: HEADINGS[b.type], children: toRuns(b.runs), spacing: { before: b.type === 'h1' ? 0 : 280, after: 120 } });
            case 'quote':
                return new Paragraph({ children: toRuns(b.runs, { color: '0E8A7E' }), shading: { fill: 'E6F5F3' }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: '0E8A7E', space: 6 } }, spacing: { after: 120 } });
            case 'li':
                return new Paragraph({ children: toRuns(b.runs), bullet: { level: 0 }, spacing: { after: 60 } });
            case 'hr':
                return new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 1 } }, spacing: { before: 200, after: 200 } });
            default:
                return new Paragraph({ children: toRuns(b.runs), alignment: AlignmentType.LEFT, spacing: { after: 120 } });
        }
    });
    const doc = new Document({
        title,
        styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
        sections: [{ children }],
    });
    return Packer.toBuffer(doc);
};

// DejaVu Sans covers Latin + Greek (pdfkit's built-in fonts do not render Greek).
const FONT_DIR = path.join(path.dirname(require.resolve('dejavu-fonts-ttf/package.json')), 'ttf');
const FONTS = {
    regular: path.join(FONT_DIR, 'DejaVuSans.ttf'),
    bold: path.join(FONT_DIR, 'DejaVuSans-Bold.ttf'),
    italic: path.join(FONT_DIR, 'DejaVuSans-Oblique.ttf'),
    boldItalic: path.join(FONT_DIR, 'DejaVuSans-BoldOblique.ttf'),
};

export const buildPdf = (title: string, markdown: string): Promise<Buffer> =>
    new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: title } });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const fontFor = (r: InlineRun, forceBold = false) => (r.bold || forceBold ? (r.italic ? FONTS.boldItalic : FONTS.bold) : r.italic ? FONTS.italic : FONTS.regular);
        const write = (runs: InlineRun[], size: number, opts: { bold?: boolean; color?: string; indent?: number; gap?: number; bullet?: boolean } = {}) => {
            const x = doc.page.margins.left + (opts.indent ?? 0);
            const width = doc.page.width - doc.page.margins.left - doc.page.margins.right - (opts.indent ?? 0);
            doc.fillColor(opts.color ?? '#0f172a').fontSize(size);
            if (opts.bullet) doc.font(FONTS.regular).text('•', x - 12, doc.y, { continued: false, lineBreak: false });
            runs.forEach((r, i) => doc.font(fontFor(r, opts.bold)).text(r.text, i === 0 ? x : undefined, i === 0 ? (opts.bullet ? doc.y : undefined) : undefined, { continued: i < runs.length - 1, width, lineGap: 2 }));
            if (!runs.length) doc.text('', x);
            doc.moveDown(opts.gap ?? 0.5);
        };

        for (const b of markdownToBlocks(markdown)) {
            switch (b.type) {
                case 'h1':
                    write(b.runs, 20, { bold: true, gap: 0.6 });
                    break;
                case 'h2':
                    doc.moveDown(0.6);
                    write(b.runs, 14, { bold: true, gap: 0.3 });
                    doc.strokeColor('#e2e8f0').lineWidth(0.8).moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke();
                    doc.moveDown(0.5);
                    break;
                case 'h3':
                    write(b.runs, 12, { bold: true });
                    break;
                case 'quote':
                    write(b.runs, 10, { color: '#0e8a7e', indent: 10 });
                    break;
                case 'li':
                    write(b.runs, 10.5, { indent: 16, gap: 0.2, bullet: true });
                    break;
                case 'hr':
                    doc.moveDown(0.5);
                    doc.strokeColor('#cbd5e1').lineWidth(0.8).moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke();
                    doc.moveDown(0.8);
                    break;
                default:
                    write(b.runs, 10.5);
            }
        }
        doc.end();
    });
