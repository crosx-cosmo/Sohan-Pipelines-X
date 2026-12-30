import { businessInfo } from '@/lib/business-info';
import { SITE_LOGO_URL } from '@/lib/site-logo';

export interface VisitingCardData {
  workshopName: string;
  workshopAddress: string;
  workshopPin: string;
}

export const DEALER_PRIMARY_PHONE = '+918670143003';
export const DEALER_PRIMARY_DISPLAY = '8670143003';
export const DEALER_SECONDARY_PHONE = '+919382882517';
export const DEALER_SECONDARY_DISPLAY = '9382882517';

function pdfSafeText(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .replace(/₹/g, 'Rs. ')
    .replace(/[•·]/g, '*')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfLiteral(str: string): string {
  return pdfSafeText(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = pdfSafeText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * 1. Downloads a rich vCard 3.0 (.vcf) file with both official numbers & Authorized Dealer details
 */
export function downloadVisitingCardVcf(data: VisitingCardData): void {
  const cleanAddress = data.workshopAddress.replace(/\r?\n/g, ', ');
  const siteUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://sohan-pipelines.netlify.app';

  const vcardLines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${businessInfo.name}`,
    `N:Pipeline's;Sohan;;;`,
    `ORG:${businessInfo.name} - Total Plumbing Solution`,
    `TITLE:Authorized Dealer (Jaguar, Prayag, Vessco, Ori-Plast, Supreme) & Plumbing Services`,
    `TEL;TYPE=CELL,VOICE,PREF:${DEALER_PRIMARY_PHONE}`,
    `TEL;TYPE=WORK,VOICE:${DEALER_SECONDARY_PHONE}`,
    `ITEM1.TEL:${DEALER_SECONDARY_PHONE}`,
    `ITEM1.X-ABLabel:WhatsApp & Service Helpline`,
    `EMAIL;TYPE=WORK,INTERNET:${businessInfo.email}`,
    `ADR;TYPE=WORK:;;${cleanAddress};Bahardaltitia, Keshrambha, Dantan, Paschim Medinipur;West Bengal;${data.workshopPin};India`,
    `URL:${siteUrl}`,
    `ITEM2.URL:${businessInfo.googleMapsUrl}`,
    `ITEM2.X-ABLabel:Google Maps Location`,
    `NOTE:Sohan Pipeline's - Total Plumbing Solution. Mob: ${DEALER_PRIMARY_DISPLAY} / ${DEALER_SECONDARY_DISPLAY}. Authorized Dealer: Jaguar, Prayag Bath Fittings, Vessco Water, Ori-Plast, Supreme. Pipes & Fittings (PVC/CPVC/HDPE), Bathroom Fittings, Sanitary Ware, Plumbing Services & Genuine Brands. Location: BAHARDALTITIA  ||  KESHRAMBHA  ||  DANTAN  ||  PASCHIM MEDINIPUR.`,
    'END:VCARD',
  ].join('\r\n');

  const blob = new Blob([vcardLines], {
    type: 'text/vcard;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Sohan-Pipelines-Visiting-Card.vcf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * 2. Builds & downloads a standalone PDF 1.4 Official Visiting Card Sheet (Front & Back)
 * Modeled faithfully on the physical Sohan Pipeline's Showroom & Visiting Card Board.
 */
export function downloadVisitingCardPdf(data: VisitingCardData): void {
  const ops: string[] = [];

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number
  ) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
    ops.push(
      `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`
    );
  };

  const drawStrokeRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number,
    lineWidth = 0.75
  ) => {
    ops.push(`${lineWidth} w`);
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
    ops.push(
      `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`
    );
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    r: number,
    g: number,
    b: number,
    lineWidth = 0.6
  ) => {
    ops.push(`${lineWidth} w`);
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
    ops.push(
      `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
    );
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3' = 'F1',
    r = 1,
    g = 1,
    b = 1
  ) => {
    const safe = escapePdfLiteral(text);
    if (!safe) return;
    ops.push('BT');
    ops.push(`/${font} ${size} Tf`);
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} Td`);
    ops.push(`(${safe}) Tj`);
    ops.push('ET');
  };

  // Bright Warm Ivory A4 Sheet (595.28 x 841.89)
  drawRect(0, 0, 595.28, 841.89, 0.98, 0.984, 0.992);

  // Sheet Top Print Header
  drawRect(0, 772, 595.28, 69.89, 0.043, 0.145, 0.278); // Royal Prussian Blue
  drawRect(0, 767, 595.28, 5, 0.85, 0.68, 0.26); // Metallic Gold
  drawText(
    "SOHAN PIPELINE'S — OFFICIAL SHOWROOM & DEALER VISITING CARD SHEET",
    36,
    808,
    13,
    'F2',
    0.98,
    0.85,
    0.45
  );
  drawText(
    `Authorized Dealer: Jaguar | Prayag | Vessco | Ori-Plast | Supreme   |   Mob: ${DEALER_PRIMARY_DISPLAY} / ${DEALER_SECONDARY_DISPLAY}`,
    36,
    789,
    8.5,
    'F1',
    1,
    1,
    1
  );

  // =========================================================================
  // CARD 1: FRONT SIDE — HAND-CRAFTED SHOWROOM SIGNBOARD LAYOUT
  // (x=36, y=432, width=523, height=296)
  // =========================================================================
  const cx = 36;
  const fy = 432;
  const cw = 523;
  const ch = 296;

  drawText(
    '01. FRONT SIDE — AUTHORIZED DEALER & TOTAL PLUMBING SOLUTION CARD',
    cx,
    fy + ch + 10,
    8.5,
    'F2',
    0.05,
    0.16,
    0.32
  );

  // Main Card Base (Royal Showroom Blue)
  drawRect(cx, fy, cw, ch, 0.043, 0.145, 0.278);

  // Left Wing: Crisp White Authorized Dealer Column (width=104)
  drawRect(cx, fy + 64, 104, ch - 64, 0.98, 0.985, 0.995);
  drawLine(cx + 104, fy + 64, cx + 104, fy + ch, 0.85, 0.68, 0.26, 1.5);

  drawText('AUTHORIZED DEALER', cx + 8, fy + ch - 20, 7.2, 'F2', 0.15, 0.2, 0.28);
  drawLine(cx + 8, fy + ch - 25, cx + 96, fy + ch - 25, 0.82, 0.85, 0.9, 0.6);

  // 5 Authorized Brands in Left White Wing
  drawText('JAGUAR', cx + 18, fy + ch - 44, 11, 'F2', 0.08, 0.1, 0.15);
  drawText('Complete Bathroom Solutions', cx + 8, fy + ch - 53, 5.8, 'F1', 0.3, 0.35, 0.42);

  drawText('prayag', cx + 20, fy + ch - 74, 11.5, 'F2', 0.08, 0.1, 0.15);
  drawText('BATH FITTINGS', cx + 22, fy + ch - 84, 6.2, 'F2', 0.25, 0.3, 0.38);

  drawText('VESSCO', cx + 16, fy + ch - 105, 11, 'F2', 0.0, 0.32, 0.65);
  drawText('WATER', cx + 48, fy + ch - 114, 6.5, 'F2', 0.2, 0.55, 0.82);

  drawText('Ori-Plast', cx + 14, fy + ch - 135, 11.5, 'F2', 0.82, 0.1, 0.14);
  drawText('LIFE LINES... NOT JUST PIPE LINES', cx + 6, fy + ch - 144, 5.2, 'F2', 0.15, 0.18, 0.22);

  // Supreme Red Box
  drawRect(cx + 10, fy + ch - 174, 84, 18, 0.84, 0.11, 0.15);
  drawText('Supreme', cx + 23, fy + ch - 168, 11, 'F2', 1, 1, 1);
  drawText('People who know plastics best', cx + 9, fy + ch - 184, 5.8, 'F2', 0.12, 0.15, 0.2);

  // Right Wing: Crisp White Emblem & Motto Column (width=88)
  const rx = cx + cw - 88;
  drawRect(rx, fy + 64, 88, ch - 64, 0.98, 0.985, 0.995);
  drawLine(rx, fy + 64, rx, fy + ch, 0.85, 0.68, 0.26, 1.5);

  // Crest Box in Right Wing
  drawStrokeRect(rx + 10, fy + ch - 62, 68, 42, 0.04, 0.24, 0.52, 1);
  drawText("Sohan Pipeline's", rx + 14, fy + ch - 42, 7.2, 'F2', 0.04, 0.24, 0.52);
  drawText('EST. 2015', rx + 26, fy + ch - 53, 6.2, 'F2', 0.82, 0.1, 0.14);

  drawText('Flowing', rx + 18, fy + ch - 90, 9.5, 'F2', 0.12, 0.16, 0.22);
  drawText('Towards a', rx + 14, fy + ch - 103, 9, 'F2', 0.12, 0.16, 0.22);
  drawText('Better Home', rx + 12, fy + ch - 116, 9.5, 'F2', 0.12, 0.16, 0.22);
  drawLine(rx + 14, fy + ch - 122, rx + 74, fy + ch - 119, 0.84, 0.11, 0.15, 1.5);

  // Center Panel Top Motto & Crimson Red Phone Pill
  const mx = cx + 112;
  drawText(
    'QUALITY PLUMBING  |  RELIABLE SERVICE  |  A BETTER TOMORROW',
    mx + 4,
    fy + ch - 22,
    6.2,
    'F2',
    0.85,
    0.9,
    0.96
  );

  // Top-Right Crimson Phone Pill inside Center Panel
  drawRect(rx - 118, fy + ch - 38, 114, 30, 0.84, 0.11, 0.15);
  drawStrokeRect(rx - 118, fy + ch - 38, 114, 30, 0.96, 0.78, 0.35, 0.8);
  drawText(`Mob: ${DEALER_PRIMARY_DISPLAY}`, rx - 110, fy + ch - 21, 8.8, 'F2', 1, 1, 1);
  drawText(`     ${DEALER_SECONDARY_DISPLAY}`, rx - 110, fy + ch - 32, 8.8, 'F2', 1, 1, 1);

  // Center Hero Title: "Sohan" (Gold) + "Pipeline's" (White)
  drawText('Sohan', mx + 8, fy + ch - 74, 31, 'F2', 0.96, 0.78, 0.32);
  drawText("Pipeline's", mx + 112, fy + ch - 74, 30, 'F2', 1, 1, 1);

  // Gold Ribbon Bar: "• TOTAL PLUMBING SOLUTION •"
  drawRect(mx + 22, fy + ch - 102, 276, 18, 0.92, 0.75, 0.32);
  drawStrokeRect(mx + 22, fy + ch - 102, 276, 18, 0.99, 0.9, 0.58, 0.7);
  drawText(
    '*   T O T A L   P L U M B I N G   S O L U T I O N   *',
    mx + 40,
    fy + ch - 96,
    8.2,
    'F2',
    0.05,
    0.1,
    0.18
  );

  // Sub-caption below Gold Bar
  drawText(
    'COMPLETE RANGE    |    GENUINE PRODUCTS    |    EXPERT SUPPORT',
    mx + 28,
    fy + ch - 115,
    6.8,
    'F2',
    0.88,
    0.93,
    0.99
  );

  // 5 Service Category Boxes in Center Panel
  const fiveBoxes = [
    ['PIPES & FITTINGS', 'PVC | CPVC | HDPE'],
    ['BATHROOM FITTINGS', 'TAPS | SHOWERS'],
    ['SANITARY WARE', 'EWC | WASH BASIN'],
    ['PLUMBING SERVICES', 'INSTALL | REPAIR'],
    ['GENUINE BRANDS', 'DURABILITY | TRUST'],
  ];
  const boxW = 60;
  const boxGap = 4.5;
  fiveBoxes.forEach(([title, sub], idx) => {
    const bx = mx + idx * (boxW + boxGap);
    const by = fy + ch - 168;
    drawRect(bx, by, boxW, 44, 0.03, 0.11, 0.22);
    drawStrokeRect(bx, by, boxW, 44, 0.85, 0.68, 0.26, 0.6);
    drawText(title, bx + 3, by + 16, 5.4, 'F2', 0.96, 0.82, 0.42);
    drawText(sub, bx + 3, by + 7, 4.7, 'F1', 0.82, 0.88, 0.95);
  });

  // Full-Width Band 1: Crimson Red Trust Ribbon (y = fy + 44, h = 20)
  drawRect(cx, fy + 44, cw, 20, 0.82, 0.1, 0.14);
  drawText(
    'EVERY HOME DESERVES BETTER PLUMBING   |   Your Trusted Plumbing Partner',
    cx + 68,
    fy + 51,
    8.5,
    'F2',
    1,
    1,
    1
  );

  // Full-Width Band 2: Emerald Green Location Ribbon (y = fy + 22, h = 22)
  drawRect(cx, fy + 22, cw, 22, 0.02, 0.42, 0.24);
  drawText(
    'BAHARDALTITIA     ||     KESHRAMBHA     ||     DANTAN     ||     PASCHIM MEDINIPUR',
    cx + 48,
    fy + 30,
    8.2,
    'F2',
    1,
    1,
    1
  );

  // Full-Width Band 3: Dark Navy Bottom Guarantee Strip + Gold "Build Connect Flow" Plaque (y = fy, h = 22)
  drawRect(cx, fy, cw - 115, 22, 0.025, 0.08, 0.16);
  drawText(
    'WIDE PRODUCT RANGE   |   GENUINE & BRANDED PRODUCTS   |   EXPERT GUIDANCE   |   CUSTOMER SATISFACTION',
    cx + 12,
    fy + 8,
    6.1,
    'F2',
    0.9,
    0.94,
    0.98
  );

  // Bottom-Right Gold Plaque
  drawRect(cx + cw - 115, fy, 115, 22, 0.88, 0.71, 0.31);
  drawText('Build  Connect  Flow', cx + cw - 102, fy + 7, 8.5, 'F2', 0.08, 0.1, 0.14);

  // Outer Card Border
  drawStrokeRect(cx, fy, cw, ch, 0.75, 0.6, 0.25, 1.2);

  // =========================================================================
  // CARD 2: BACK SIDE — BRIGHT PRINT DIRECTORY, DEALER MATRIX & ADDRESS
  // (x=36, y=96, width=523, height=286)
  // =========================================================================
  const by = 96;
  const bh = 286;

  drawText(
    '02. BACK SIDE — COMPLETE DEALERSHIP SCOPE, WORKSHOP ADDRESS & DISPATCH DIRECTORY',
    cx,
    by + bh + 10,
    8.5,
    'F2',
    0.05,
    0.16,
    0.32
  );

  // Crisp Print Ivory Card Surface
  drawRect(cx, by, cw, bh, 1, 1, 1);
  drawStrokeRect(cx, by, cw, bh, 0.043, 0.145, 0.278, 1.2);

  // Top Royal Blue & Gold Header Bar on Back Card
  drawRect(cx, by + bh - 44, cw, 44, 0.043, 0.145, 0.278);
  drawRect(cx, by + bh - 48, cw, 4, 0.88, 0.71, 0.31);
  drawText(
    "SOHAN PIPELINE'S — AUTHORIZED DEALER & TOTAL PLUMBING SOLUTION",
    cx + 18,
    by + bh - 24,
    11,
    'F2',
    0.98,
    0.85,
    0.45
  );
  drawText(
    `Direct Mobile & WhatsApp: +91 ${DEALER_PRIMARY_DISPLAY}  /  +91 ${DEALER_SECONDARY_DISPLAY}`,
    cx + 18,
    by + bh - 37,
    8.2,
    'F2',
    1,
    1,
    1
  );

  // Left Column: 5 Core Product & Service Divisions
  const pillars = [
    [
      '01. PIPES & FITTINGS (PVC | CPVC | HDPE)',
      'Authorized dealer for Ori-Plast, Supreme & Vessco heavy-duty pressure & agricultural piping.',
    ],
    [
      '02. BATHROOM FITTINGS (TAPS | SHOWERS | ACCESSORIES)',
      'Complete range of Jaguar & Prayag bath fittings, concealed diverters, mixers & rain showers.',
    ],
    [
      '03. SANITARY WARE (EWC | WASH BASIN | URINALS)',
      'Modern ceramic western commodes, tabletop wash basins, cisterns & bathroom suites.',
    ],
    [
      '04. PLUMBING SERVICES (INSTALLATION | REPAIR | MAINTENANCE)',
      'Certified leak detection, overhead tank & motor fitting, pipeline laying & rapid repairs.',
    ],
  ];

  pillars.forEach(([title, desc], idx) => {
    const py = by + bh - 70 - idx * 38;
    drawText(title, cx + 18, py, 8.2, 'F2', 0.043, 0.145, 0.278);
    drawText(desc, cx + 18, py - 12, 7.3, 'F1', 0.22, 0.28, 0.36);
  });

  // Workshop Location Box on Back Card
  drawRect(cx + 18, by + 34, cw - 36, 46, 0.95, 0.97, 0.99);
  drawStrokeRect(cx + 18, by + 34, cw - 36, 46, 0.02, 0.42, 0.24, 0.8);
  drawText(
    `SHOWROOM & WORKSHOP HUB (PIN: ${data.workshopPin})  |  HOURS: ${businessInfo.hours} (${businessInfo.hoursDays})`,
    cx + 28,
    by + 66,
    7.5,
    'F2',
    0.02,
    0.42,
    0.24
  );

  const addrLines = wrapText(data.workshopAddress, 88).slice(0, 2);
  addrLines.forEach((line, idx) => {
    drawText(line, cx + 28, by + 53 - idx * 11, 7.8, 'F1', 0.1, 0.15, 0.22);
  });

  // Back Card Bottom Strip
  drawRect(cx, by, cw, 24, 0.82, 0.1, 0.14);
  drawText(
    'EVERY HOME DESERVES BETTER PLUMBING   |   BAHARDALTITIA  ||  KESHRAMBHA  ||  DANTAN  ||  PASCHIM MEDINIPUR',
    cx + 20,
    by + 9,
    7.4,
    'F2',
    1,
    1,
    1
  );

  // Page Footer Note
  drawText(
    `Official Showroom Card  |  Mob: ${DEALER_PRIMARY_DISPLAY}, ${DEALER_SECONDARY_DISPLAY}  |  Email: ${businessInfo.email}`,
    36,
    54,
    8,
    'F1',
    0.28,
    0.35,
    0.45
  );

  const contentStream = ops.join('\n');
  const encoder = new TextEncoder();
  const streamBytesLength = encoder.encode(contentStream).length;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `7 0 obj\n<< /Length ${streamBytesLength} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdfBody = '%PDF-1.4\n';
  const offsets: number[] = [];

  for (const obj of objects) {
    offsets.push(encoder.encode(pdfBody).length);
    pdfBody += obj;
  }

  const xrefOffset = encoder.encode(pdfBody).length;
  pdfBody += `xref\n0 ${objects.length + 1}\n`;
  pdfBody += '0000000000 65535 f \n';
  for (const offset of offsets) {
    pdfBody += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }

  pdfBody += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = encoder.encode(pdfBody);
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Sohan-Pipelines-Official-Visiting-Card.pdf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * 3. Renders a High-DPI Print-Authentic PNG (1600x900) matching the Sohan Pipeline's Dealer Signboard & Visiting Card
 */
export async function downloadVisitingCardPng(
  data: VisitingCardData,
  qrImageUrl: string
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const loadImage = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const [logoImg, qrImg] = await Promise.all([
    loadImage(SITE_LOGO_URL),
    loadImage(qrImageUrl),
  ]);

  // 1. Center Royal Showroom Blue Background
  const centerGrad = ctx.createLinearGradient(0, 0, 1600, 680);
  centerGrad.addColorStop(0, '#071F3B');
  centerGrad.addColorStop(0.5, '#0D335E');
  centerGrad.addColorStop(1, '#061A33');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(0, 0, 1600, 900);

  // Warm overhead spotlight glow in center
  const spotGrad = ctx.createRadialGradient(800, 180, 30, 800, 240, 560);
  spotGrad.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
  spotGrad.addColorStop(1, 'rgba(7, 31, 59, 0)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(260, 0, 1080, 680);

  // 2. Left Curved White Wing (Authorized Dealer Column)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(295, 0);
  ctx.quadraticCurveTo(315, 340, 365, 680);
  ctx.lineTo(0, 680);
  ctx.closePath();
  const leftWingGrad = ctx.createLinearGradient(0, 0, 340, 680);
  leftWingGrad.addColorStop(0, '#FFFFFF');
  leftWingGrad.addColorStop(1, '#F1F5F9');
  ctx.fillStyle = leftWingGrad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D4A238';
  ctx.stroke();
  ctx.restore();

  // 3. Right Curved White Wing (Logo Emblem, Motto & QR Column)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1310, 0);
  ctx.lineTo(1600, 0);
  ctx.lineTo(1600, 680);
  ctx.lineTo(1255, 680);
  ctx.quadraticCurveTo(1295, 340, 1310, 0);
  ctx.closePath();
  const rightWingGrad = ctx.createLinearGradient(1260, 0, 1600, 680);
  rightWingGrad.addColorStop(0, '#FFFFFF');
  rightWingGrad.addColorStop(1, '#F1F5F9');
  ctx.fillStyle = rightWingGrad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D4A238';
  ctx.stroke();
  ctx.restore();

  // 4. Populate Left Wing: AUTHORIZED DEALER & 5 Brand Logos
  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('AUTHORIZED DEALER', 36, 52);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, 66);
  ctx.lineTo(256, 66);
  ctx.stroke();

  // Brand 1: JAGUAR
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('JAGUAR', 52, 125);
  ctx.fillStyle = '#475569';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Complete Bathroom Solutions', 42, 146);

  // Brand 2: prayag
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText('prayag', 56, 212);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('BATH FITTINGS', 62, 236);

  // Brand 3: VESSCO WATER
  ctx.fillStyle = '#0054A6';
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('VESSCO', 46, 304);
  ctx.fillStyle = '#0284C7';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('WATER', 142, 326);

  // Brand 4: Ori-Plast
  ctx.fillStyle = '#D91B24';
  ctx.font = 'italic bold 40px Georgia, serif';
  ctx.fillText('Ori-Plast®', 42, 392);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LIFE LINES... NOT JUST PIPE LINES', 38, 414);

  // Brand 5: Supreme
  ctx.fillStyle = '#D91B24';
  ctx.beginPath();
  ctx.roundRect(38, 444, 218, 52, 6);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic bold 38px system-ui, sans-serif';
  ctx.fillText('Supreme', 62, 482);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('People who know plastics best', 42, 518);

  // Bottom-Left Pipe Bundle Illustration Accent
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  [
    [54, 608, 32],
    [122, 616, 30],
    [188, 622, 28],
    [88, 562, 28],
    [154, 568, 28],
  ].forEach(([px, py, r]) => {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, r * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
  });

  // 5. Center Section Header & Crimson Red Mobile Badge
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(
    'QUALITY PLUMBING   |   RELIABLE SERVICE   |   A BETTER TOMORROW',
    350,
    66
  );

  // Crimson Red Phone Badge (Top Right of Center Panel)
  const phoneGrad = ctx.createLinearGradient(980, 22, 1295, 118);
  phoneGrad.addColorStop(0, '#EF232C');
  phoneGrad.addColorStop(1, '#B30F17');
  ctx.fillStyle = phoneGrad;
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(985, 24, 310, 92, 46);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText(`Mob: ${DEALER_PRIMARY_DISPLAY}`, 1045, 64);
  ctx.fillText(`       ${DEALER_SECONDARY_DISPLAY}`, 1045, 98);

  // 6. Hero Title: "Sohan" (Metallic Gold) + "Pipeline's" (Crisp Pearl White)
  const goldGrad = ctx.createLinearGradient(340, 120, 340, 260);
  goldGrad.addColorStop(0, '#FFF3B0');
  goldGrad.addColorStop(0.45, '#E5B03A');
  goldGrad.addColorStop(1, '#9E680E');

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = goldGrad;
  ctx.font = 'bold 118px Georgia, serif';
  ctx.fillText('Sohan', 345, 242);

  // Water Droplet under the 'h' of Sohan
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(536, 265, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 112px Georgia, serif';
  ctx.fillText("Pipeline's", 715, 242);
  ctx.restore();

  // 7. Brushed Gold Ribbon: "• TOTAL PLUMBING SOLUTION •"
  const barGrad = ctx.createLinearGradient(410, 285, 1190, 345);
  barGrad.addColorStop(0, '#C89228');
  barGrad.addColorStop(0.5, '#FDE68A');
  barGrad.addColorStop(1, '#C89228');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(410, 286, 770, 54, 27);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('•   T O T A L   P L U M B I N G   S O L U T I O N   •', 452, 323);

  // Subtitle under Gold Bar
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(
    'COMPLETE RANGE     |     GENUINE PRODUCTS     |     EXPERT SUPPORT',
    458,
    378
  );

  // 8. 5 Gold-Bordered Service Category Boxes
  const categories = [
    { title: 'PIPES & FITTINGS', sub: 'PVC | CPVC | HDPE', icon: 'pipes' },
    { title: 'BATHROOM FITTINGS', sub: 'TAPS | SHOWERS | ACCESSORIES', icon: 'tap' },
    { title: 'SANITARY WARE', sub: 'EWC | WASH BASIN | URINALS', icon: 'wc' },
    { title: 'PLUMBING SERVICES', sub: 'INSTALL | REPAIR | MAINTAIN', icon: 'tools' },
    { title: 'GENUINE BRANDS', sub: 'DURABILITY | TRUST | VALUE', icon: 'gear' },
  ];

  categories.forEach((cat, idx) => {
    const bx = 368 + idx * 176;
    const by = 404;
    const bw = 164;
    const bh = 160;

    ctx.fillStyle = 'rgba(5, 20, 42, 0.88)';
    ctx.strokeStyle = 'rgba(229, 176, 58, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    // Gold Icon Badge Center
    ctx.fillStyle = '#F5C451';
    ctx.beginPath();
    ctx.arc(bx + bw / 2, by + 54, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#071F3B';
    ctx.font = '900 18px system-ui, sans-serif';
    const badgeSym =
      cat.icon === 'pipes'
        ? '◎'
        : cat.icon === 'tap'
        ? '🚰'
        : cat.icon === 'wc'
        ? '🚽'
        : cat.icon === 'tools'
        ? '🛠'
        : '★';
    ctx.fillText(badgeSym, bx + bw / 2 - 10, by + 61);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(cat.title, bx + 12, by + 114);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText(cat.sub, bx + 10, by + 138);
  });

  // 9. Right Wing Content: Sohan Pipeline's Emblem, Script Motto & Scannable QR
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(1360, 28, 190, 125, 16);
    ctx.clip();
    ctx.drawImage(logoImg, 1360, 28, 190, 125);
    ctx.restore();
  } else {
    ctx.fillStyle = '#0054A6';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText("Sohan Pipeline's", 1358, 95);
  }

  ctx.fillStyle = '#1E293B';
  ctx.font = 'italic bold 31px Georgia, serif';
  ctx.fillText('Flowing', 1385, 210);
  ctx.fillText('Towards a', 1375, 248);
  ctx.fillText('Better Home', 1368, 286);

  ctx.strokeStyle = '#D91B24';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1375, 302);
  ctx.lineTo(1545, 290);
  ctx.stroke();

  // Scannable QR Code in Right Wing
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1348, 340, 216, 246, 18);
  ctx.fill();
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, 1362, 352, 188, 188);
  }
  ctx.fillStyle = '#071F3B';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('SCAN FOR WHATSAPP', 1380, 566);

  // 10. Full-Width Bottom Band 1: Crimson Red Promise Strip (y=588..654)
  const redBandGrad = ctx.createLinearGradient(0, 588, 1600, 588);
  redBandGrad.addColorStop(0, '#9E0E16');
  redBandGrad.addColorStop(0.5, '#D91B24');
  redBandGrad.addColorStop(1, '#9E0E16');
  ctx.fillStyle = redBandGrad;
  ctx.fillRect(320, 588, 990, 66);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('✔  EVERY HOME DESERVES BETTER PLUMBING   |', 370, 630);
  ctx.font = 'italic bold 29px Georgia, serif';
  ctx.fillStyle = '#FDE68A';
  ctx.fillText('Your Trusted Plumbing Partner', 945, 631);

  // 11. Full-Width Band 2: Emerald Green Location Hub Strip (y=654..732)
  const greenGrad = ctx.createLinearGradient(0, 654, 1600, 654);
  greenGrad.addColorStop(0, '#034729');
  greenGrad.addColorStop(0.5, '#05683C');
  greenGrad.addColorStop(1, '#034729');
  ctx.fillStyle = greenGrad;
  ctx.fillRect(0, 654, 1600, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(
    '📍  BAHARDALTITIA     ||     KESHRAMBHA     ||     DANTAN     ||     PASCHIM MEDINIPUR',
    190,
    704
  );

  // 12. Full-Width Band 3: Bottom Feature Guarantee Bar + Brushed Gold "Build Connect Flow" Plaque (y=732..900)
  ctx.fillStyle = '#051326';
  ctx.fillRect(0, 732, 1600, 168);

  // Top gold accent rule
  ctx.fillStyle = '#D4A238';
  ctx.fillRect(0, 732, 1600, 4);

  const bottomFeatures = [
    ['WIDE PRODUCT', 'RANGE'],
    ['GENUINE & BRANDED', 'PRODUCTS'],
    ['EXPERT', 'GUIDANCE'],
    ['CUSTOMER', 'SATISFACTION'],
  ];

  bottomFeatures.forEach(([line1, line2], idx) => {
    const fx = 160 + idx * 270;
    ctx.fillStyle = '#F5C451';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('◆', fx - 38, 816);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(line1, fx, 804);
    ctx.fillText(line2, fx, 830);
  });

  // Angled Brushed Gold Plaque on Bottom Right: "Build Connect Flow"
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1235, 736);
  ctx.lineTo(1600, 736);
  ctx.lineTo(1600, 900);
  ctx.lineTo(1185, 900);
  ctx.closePath();
  const cornerGold = ctx.createLinearGradient(1200, 736, 1600, 900);
  cornerGold.addColorStop(0, '#E6BA56');
  cornerGold.addColorStop(0.5, '#FDF0B6');
  cornerGold.addColorStop(1, '#C48B24');
  ctx.fillStyle = cornerGold;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#1E1B18';
  ctx.font = 'italic bold 38px Georgia, serif';
  ctx.fillText('Build   Connect   Flow', 1235, 830);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Sohan-Pipelines-Visiting-Card.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}
