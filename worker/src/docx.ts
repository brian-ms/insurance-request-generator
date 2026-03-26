import { Document, Paragraph, TextRun, HeadingLevel, AlignmentType, Packer } from 'docx';
import type { DealSchema } from './schema';

export async function buildDocx(subject: string, body: string, _schema: DealSchema): Promise<Uint8Array> {
  const lines = body.split('\n');

  const children: Paragraph[] = [
    new Paragraph({ text: subject, heading: HeadingLevel.HEADING_1, alignment: AlignmentType.LEFT }),
    new Paragraph({ text: '' }),
    ...lines.map(line => {
      const isBullet = line.trim().startsWith('•');
      const text = line.replace(/^•\s*/, '').trim();
      if (!text) return new Paragraph({ text: '' });
      if (isBullet) {
        return new Paragraph({
          children: [new TextRun({ text: '• ' + text })],
          indent: { left: 360 },
        });
      }
      const isBold = /^[A-Z\s\/&]+:/.test(line.trim());
      return new Paragraph({ children: [new TextRun({ text: line, bold: isBold })] });
    }),
  ];

  const doc = new Document({ sections: [{ children }], creator: 'Insurance Request Generator', title: subject });
  return new Uint8Array(await Packer.toBuffer(doc));
}
