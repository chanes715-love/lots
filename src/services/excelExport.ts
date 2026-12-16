import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import { formatBallNumber, type DrawnRecord } from '../domain/types';

function formatFileTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(
    date.getHours()
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function sanitizeFileBase(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]/g, '').trim();
  return cleaned || '長安國小家長會聯誼賓果活動';
}

/**
 * Exports drawn gachapon records as a native `.xlsx` Excel workbook
 * sorted chronologically from draw #1 to the latest draw.
 */
export async function exportHistoryToExcel(
  history: DrawnRecord[],
  endNumber: number,
  machineTitle = '長安國小家長會聯誼賓果活動'
): Promise<string> {
  const chronological = [...history].sort((a, b) => a.drawIndex - b.drawIndex);

  const headerStyle = {
    fontWeight: 'bold' as const,
    color: '#FFFFFF',
    backgroundColor: '#C8231D',
    align: 'center' as const,
    alignVertical: 'center' as const,
    height: 24,
  };

  const rows: Row[] = [
    [
      { value: '抽號順序', ...headerStyle },
      { value: '抽出號碼', ...headerStyle },
      { value: '號碼顯示', ...headerStyle },
      { value: '扭蛋款式', ...headerStyle },
      { value: '開獎時間', ...headerStyle },
    ],
    ...chronological.map((item) => [
      { type: Number, value: item.drawIndex, align: 'center' as const },
      { type: Number, value: item.number, align: 'center' as const, fontWeight: 'bold' as const },
      {
        type: String,
        value: `${formatBallNumber(item.number, endNumber)} 號`,
        align: 'center' as const,
      },
      { type: String, value: item.theme.name, align: 'center' as const },
      { type: String, value: item.timestamp, align: 'center' as const },
    ]),
  ];

  const fileName = `${sanitizeFileBase(machineTitle)}_抽號紀錄_${formatFileTimestamp(new Date())}.xlsx`;

  await writeXlsxFile(
    rows,
    {
      sheet: '抽號紀錄',
      columns: [
        { width: 12 },
        { width: 12 },
        { width: 14 },
        { width: 14 },
        { width: 14 },
      ],
    },
    { fontFamily: 'Noto Serif TC' }
  ).toFile(fileName);

  return fileName;
}
