import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Packer,
} from 'docx';
import type { DealSchema } from './schema';

function fmt(n: number | null, prefix = '$'): string {
  if (n == null) return 'TBD';
  return prefix + n.toLocaleString('en-US');
}

export async function buildDocx(subject: string, body: string, _schema: DealSchema): Promise<Uint8Array> {
  const lines = body.split('\n');

  const children: Paragraph[] = [
    new Paragraph({
      text: subject,
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.LEFT,
    }),
    new Paragraph({ text: '' }),
    ...lines.map(line => {
      const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-');
      const text = line.replace(/^[•\-]\s*/, '').trim();
      if (!text) return new Paragraph({ text: '' });
      if (isBullet) {
        return new Paragraph({
          children: [new TextRun({ text: '• ' + text })],
          indent: { left: 360 },
        });
      }
      // Bold section headers (ALL CAPS or ends with colon)
      const isBold = /^[A-Z\s\/&]+:/.test(line.trim()) || /^[A-Z\s\/&]{6,}$/.test(line.trim());
      return new Paragraph({
        children: [new TextRun({ text: line, bold: isBold })],
      });
    }),
  ];

  const doc = new Document({
    sections: [
      {
        children,
      },
    ],
    creator: 'Insurance Request Generator',
    title: subject,
  });

  const buffer = await Packer.toBuffer(doc);
  return new Uint8Array(buffer);
}
