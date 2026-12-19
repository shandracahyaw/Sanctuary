import jsPDF from 'jspdf';
import autoTable, { UserOptions } from 'jspdf-autotable';

export const UT_LOGO_ASSET_PATH =
  '/assets/aistudio/Universitas_Terbuka__UT__Logo_-_Colored_-_2580x2048_-_zonalogo.com_2b36daf5.png';

export const UT_COLORS = {
  navy: [13, 51, 122] as [number, number, number],         // #0D337A
  navyMedium: [30, 58, 138] as [number, number, number],   // #1E3A8A
  gold: [255, 209, 0] as [number, number, number],         // #FFD100
  slateDark: [15, 23, 42] as [number, number, number],     // #0F172A
  slateText: [30, 41, 59] as [number, number, number],     // #1E293B
  slateLabel: [71, 85, 105] as [number, number, number],   // #475569
  slateMuted: [100, 116, 139] as [number, number, number], // #64748B
  cardBg: [248, 250, 252] as [number, number, number],     // #F8FAFC
  cardBorder: [203, 213, 225] as [number, number, number], // #CBD5E1
  gridLine: [226, 232, 240] as [number, number, number],   // #E2E8F0
  totalBg: [239, 246, 255] as [number, number, number],    // #EFF6FF
  sigLine: [148, 163, 184] as [number, number, number],    // #94A3B8
  white: [255, 255, 255] as [number, number, number],
  yellowNA: [254, 240, 138] as [number, number, number],   // #FEF08A
};

let cachedLogoDataUrl: string | null = null;
let cachedWaveDataUrl: string | null = null;

/**
 * Loads the official attached Universitas Terbuka colored logo PNG and caches a high-DPI PNG data URL
 * preserving its native 2580:2048 aspect ratio.
 */
export async function preloadUTLogoDataUrl(): Promise<string> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  if (typeof document === 'undefined') return '';

  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(getFallbackUTLogoDataUrl()), 3000);
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      clearTimeout(timer);
      try {
        // Scale cleanly to 774x614 (~30% of 2580x2048): razor-sharp at 600+ DPI in PDF while keeping file light
        const targetW = 774;
        const targetH = Math.round((img.naturalHeight / (img.naturalWidth || 1)) * targetW) || 614;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(getFallbackUTLogoDataUrl());
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        cachedLogoDataUrl = canvas.toDataURL('image/png');
        resolve(cachedLogoDataUrl);
      } catch {
        resolve(getFallbackUTLogoDataUrl());
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(getFallbackUTLogoDataUrl());
    };
    img.src = UT_LOGO_ASSET_PATH;
  });
}

/**
 * Generates a crisp fallback emblem if the image asset fails to load.
 */
function getFallbackUTLogoDataUrl(): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 334;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const navy = '#0D337A';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = navy;
  ctx.beginPath();
  ctx.arc(210, 120, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = navy;
  ctx.font = 'bold 31px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('UNIVERSITAS TERBUKA', 210, 260);
  return canvas.toDataURL('image/png');
}

/**
 * Generates a clean default vector profile icon portrait on canvas when profile photo is absent/deleted or CORS-blocked.
 */
function createDefaultAvatarDataUrl(): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, 0, 280);
  grad.addColorStop(0, '#F1F5F9');
  grad.addColorStop(1, '#E2E8F0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 240, 280);

  // Clean vector person silhouette (head + rounded shoulders)
  ctx.fillStyle = '#94A3B8';

  // Head
  ctx.beginPath();
  ctx.arc(120, 96, 42, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders / torso
  ctx.beginPath();
  ctx.moveTo(36, 252);
  ctx.bezierCurveTo(36, 186, 74, 154, 120, 154);
  ctx.bezierCurveTo(166, 154, 204, 186, 204, 252);
  ctx.lineTo(204, 280);
  ctx.lineTo(36, 280);
  ctx.closePath();
  ctx.fill();

  return canvas.toDataURL('image/png');
}

/**
 * Loads a student's profile photo as a PNG data URL with graceful fallback to a default vector profile portrait.
 */
export async function loadStudentPhotoDataUrl(
  photoUrl?: string | null,
  _fallbackName?: string
): Promise<string> {
  if (typeof document === 'undefined') return '';
  if (!photoUrl) return createDefaultAvatarDataUrl();
  if (photoUrl.startsWith('data:')) return photoUrl;

  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(createDefaultAvatarDataUrl()), 2500);
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 240;
        canvas.height = img.naturalHeight || 280;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(createDefaultAvatarDataUrl());
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(createDefaultAvatarDataUrl());
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(createDefaultAvatarDataUrl());
    };
    img.src = photoUrl;
  });
}

/**
 * Preloads both the official UT logo asset and the student's portrait photo in parallel.
 */
export async function prepareUTPdfAssets(
  photoUrl?: string | null,
  studentName?: string
): Promise<{ logoDataUrl: string; photoDataUrl: string }> {
  const [logoDataUrl, photoDataUrl] = await Promise.all([
    preloadUTLogoDataUrl(),
    loadStudentPhotoDataUrl(photoUrl, studentName),
  ]);
  return { logoDataUrl, photoDataUrl };
}

/**
 * Generates the smooth two-tone curved bottom wave (UT Gold + Royal Navy) matching the reference PDF.
 */
export function getUTBottomWaveDataUrl(): string {
  if (cachedWaveDataUrl) return cachedWaveDataUrl;
  if (typeof document === 'undefined') return '';

  const w = 1680;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, w, h);

  // Back wave: UT Gold (#FFD100)
  ctx.fillStyle = '#FFD100';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.bezierCurveTo(w * 0.25, h * 0.92, w * 0.56, h * 0.22, w, h * 0.14);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Front overlapping wave: Royal Navy (#0D337A)
  ctx.fillStyle = '#0D337A';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.42);
  ctx.bezierCurveTo(w * 0.28, h * 0.86, w * 0.68, h * 0.82, w, h * 0.34);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  cachedWaveDataUrl = canvas.toDataURL('image/png');
  return cachedWaveDataUrl;
}

/**
 * Draws the top Royal Navy bar + Gold accent stripe at y=0..6mm.
 */
export function drawUTTopBar(doc: jsPDF) {
  doc.setFillColor(...UT_COLORS.navy);
  doc.rect(0, 0, 210, 4.5, 'F');
  doc.setFillColor(...UT_COLORS.gold);
  doc.rect(0, 4.5, 210, 1.5, 'F');
}

export interface UTHeaderOptions {
  universityTitle?: string;
  docTitle: string;
  subtitle: string;
  programSubtitle?: string;
  logoDataUrl?: string;
}

/**
 * Draws the top bar, official UT colored emblem on the left, clean 4-line institutional header on the right,
 * and a horizontal divider rule at y = 38.5mm.
 */
export function drawUTHeader(doc: jsPDF, opts: UTHeaderOptions): number {
  drawUTTopBar(doc);

  const logoData = opts.logoDataUrl || cachedLogoDataUrl || getFallbackUTLogoDataUrl();
  if (logoData) {
    // Official logo aspect ratio 2580x2048 (~1.2598): width 27.1mm, height 21.5mm
    doc.addImage(logoData, 'PNG', 14, 11.5, 27.1, 21.5, undefined, 'FAST');
  }

  const textX = 45.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...UT_COLORS.navy);
  doc.text(opts.universityTitle || 'UNIVERSITAS TERBUKA', textX, 16.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...UT_COLORS.slateText);
  doc.text(opts.docTitle, textX, 22.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...UT_COLORS.slateMuted);
  doc.text(opts.subtitle, textX, 27.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...UT_COLORS.navy);
  doc.text(
    opts.programSubtitle || 'Program Sistem Paket Semester Non Tatap Muka (SIPAS NON-TTM)',
    textX,
    32.2
  );

  // Subtle horizontal divider rule
  doc.setDrawColor(...UT_COLORS.gridLine);
  doc.setLineWidth(0.35);
  doc.line(14, 38.5, 196, 38.5);

  return 38.5;
}

export interface UTIdentityPair {
  label: string;
  value: string;
}

/**
 * Draws the student portrait frame on the left (`x=14..38mm`) and the rounded Student Identity Card
 * beside it (`x=42..196mm`) so both stay flush within the 182mm page content grid.
 */
export function drawUTIdentityCard(
  doc: jsPDF,
  leftRows: UTIdentityPair[],
  rightRows: UTIdentityPair[],
  startY = 44,
  photoDataUrl?: string
): number {
  const rowsCount = Math.max(leftRows.length, rightRows.length, 3);
  const rowStep = 7.0;
  const cardHeight = Math.max(28, 7 + rowsCount * rowStep);

  // Left Photo Column Frame (x=14, w=24, h=28)
  const photoBoxX = 14;
  const photoBoxW = 24;
  doc.setFillColor(...UT_COLORS.cardBg);
  doc.setDrawColor(...UT_COLORS.cardBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(photoBoxX, startY, photoBoxW, cardHeight, 3, 3, 'FD');

  if (photoDataUrl) {
    const innerPad = 1.6;
    const availW = photoBoxW - innerPad * 2;
    const availH = cardHeight - innerPad * 2;
    try {
      const props = doc.getImageProperties(photoDataUrl);
      const ratio = (props.width || 1) / (props.height || 1);
      let renderW = availW;
      let renderH = renderW / ratio;
      if (renderH > availH) {
        renderH = availH;
        renderW = renderH * ratio;
      }
      const renderX = photoBoxX + (photoBoxW - renderW) / 2;
      const renderY = startY + (cardHeight - renderH) / 2;
      doc.addImage(photoDataUrl, 'PNG', renderX, renderY, renderW, renderH, undefined, 'FAST');
    } catch {
      doc.addImage(
        photoDataUrl,
        'PNG',
        photoBoxX + innerPad,
        startY + innerPad,
        availW,
        availH,
        undefined,
        'FAST'
      );
    }
  }

  // Right Identity Metadata Card (x=42, w=154, h=cardHeight)
  const cardX = 42;
  const cardW = 154;
  doc.setFillColor(...UT_COLORS.cardBg);
  doc.setDrawColor(...UT_COLORS.cardBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(cardX, startY, cardW, cardHeight, 3, 3, 'FD');

  const firstRowY = startY + 7.2;
  doc.setFontSize(8);

  leftRows.forEach((row, idx) => {
    const y = firstRowY + idx * rowStep;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...UT_COLORS.slateLabel);
    doc.text(row.label, 47, y);
    doc.text(':', 67.5, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...UT_COLORS.slateDark);
    doc.text(row.value || '-', 70, y, { maxWidth: 46 });
  });

  rightRows.forEach((row, idx) => {
    const y = firstRowY + idx * rowStep;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...UT_COLORS.slateLabel);
    doc.text(row.label, 119.5, y);
    doc.text(':', 139.5, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...UT_COLORS.slateDark);
    doc.text(row.value || '-', 142, y, { maxWidth: 50 });
  });

  return startY + cardHeight;
}

export interface UTSummaryStripItem {
  label: string;
  value: string;
  highlight?: boolean;
  size?: 'normal' | 'medium' | 'large';
  weightRatio?: number;
}

/**
 * Draws a sleek horizontal summary strip aligned cleanly to 14mm..196mm directly under a table.
 * Supports visual size hierarchy (`normal` 8.5pt, `medium` 11pt bold for IPS, `large` 14pt bold for IPK).
 */
export function drawUTSummaryStrip(
  doc: jsPDF,
  startY: number,
  items: UTSummaryStripItem[]
): number {
  let y = startY;
  const hasTieredTypography = items.some((i) => i.size === 'medium' || i.size === 'large');
  const totalWeight = items.reduce((sum, item) => sum + (item.weightRatio || 1), 0);

  const prepared = items.map((item) => {
    const colW = (182 * (item.weightRatio || 1)) / totalWeight;
    const tier = item.size || (item.highlight ? 'large' : 'normal');
    const valFontSize = tier === 'large' ? 13.5 : tier === 'medium' ? 11 : 8.5;
    const labelMaxW = Math.max(10, colW - 8);
    const valMaxW = Math.max(10, colW - 7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    const labelLines: string[] = doc.splitTextToSize(item.label, labelMaxW);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(valFontSize);
    const valueLines: string[] = doc.splitTextToSize(item.value, valMaxW);

    const valLineStep = valFontSize * 0.42;
    const labelLineStep = 3.0;
    const labelBlockH = labelLines.length * labelLineStep;
    const valBlockH = valueLines.length * valLineStep;
    const neededH = 4.2 + labelBlockH + 2.4 + valBlockH + 3.0;

    return { item, colW, tier, valFontSize, labelLines, valueLines, labelLineStep, valLineStep, neededH };
  });

  const baseStripH = hasTieredTypography ? 17 : 14;
  const maxNeededH = Math.max(...prepared.map((p) => p.neededH), baseStripH);
  const stripH = Math.ceil(maxNeededH * 10) / 10;

  if (y + stripH > 272) {
    doc.addPage();
    drawUTTopBar(doc);
    y = 18;
  }

  doc.setFillColor(...UT_COLORS.totalBg);
  doc.setDrawColor(...UT_COLORS.cardBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, 182, stripH, 2.5, 2.5, 'FD');

  let cursorX = 14;

  prepared.forEach((p, idx) => {
    const cellX = cursorX + 4.5;

    if (idx > 0) {
      doc.setDrawColor(...UT_COLORS.cardBorder);
      doc.setLineWidth(0.25);
      doc.line(cursorX, y + 3, cursorX, y + stripH - 3);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...UT_COLORS.slateMuted);
    const labelStartY = y + (hasTieredTypography ? 5.5 : 5.2);
    p.labelLines.forEach((line, lineIdx) => {
      doc.text(line, cellX, labelStartY + lineIdx * p.labelLineStep);
    });

    if (p.tier === 'large') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13.5);
      doc.setTextColor(...UT_COLORS.navy);
    } else if (p.tier === 'medium') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...UT_COLORS.navyMedium);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...(p.item.highlight ? UT_COLORS.navy : UT_COLORS.slateDark));
    }

    const defaultValueY = hasTieredTypography
      ? p.tier === 'large'
        ? y + 13
        : p.tier === 'medium'
        ? y + 12.6
        : y + 12
      : y + 10.6;
    const minValueStartY = labelStartY + (p.labelLines.length - 1) * p.labelLineStep + 4.8;
    const valueStartY = p.valueLines.length > 1 ? Math.max(y + 10.2, minValueStartY) : Math.max(defaultValueY, minValueStartY);

    p.valueLines.forEach((line, lineIdx) => {
      doc.text(line, cellX, valueStartY + lineIdx * p.valLineStep);
    });

    cursorX += p.colW;
  });

  return y + stripH;
}

export interface UTSignatureOptions {
  city?: string;
  dateStr: string;
  roleLabel?: string;
  name?: string;
  nim?: string;
  startY: number;
  minimal?: boolean;
}

/**
 * Draws the right-aligned signature block matching the reference PDF (`Makassar, Date` / `Mahasiswa,` / gap / rule / Name / `NIM. ...`).
 * When `minimal` is true (used for KHS), draws only place & date, blank space, and a thick line underneath.
 * Automatically inserts a clean page break if it would overlap the bottom wave.
 */
export function drawUTSignature(doc: jsPDF, opts: UTSignatureOptions): number {
  let y = opts.startY;
  const blockHeight = opts.minimal ? 30 : 40;
  // Bottom wave ends around y=277mm
  if (y + blockHeight > 274) {
    doc.addPage();
    drawUTTopBar(doc);
    y = 24;
  }

  const sigLeftX = 132;
  const sigRightX = 196;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...UT_COLORS.slateText);
  doc.text(`${opts.city || 'Makassar'}, ${opts.dateStr}`, sigLeftX, y);

  if (opts.minimal) {
    const lineY = y + 24;
    doc.setDrawColor(...UT_COLORS.slateDark);
    doc.setLineWidth(0.8);
    doc.line(sigLeftX, lineY, sigRightX, lineY);
    return lineY + 2;
  }

  if (opts.roleLabel) {
    doc.text(opts.roleLabel, sigLeftX, y + 5);
  }

  const lineY = y + 24;
  doc.setDrawColor(...UT_COLORS.sigLine);
  doc.setLineWidth(0.35);
  doc.line(sigLeftX, lineY, sigRightX, lineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...UT_COLORS.slateDark);
  doc.text(opts.name || '-', sigLeftX, lineY + 5, { maxWidth: 64 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...UT_COLORS.slateLabel);
  doc.text(`NIM. ${opts.nim || '-'}`, sigLeftX, lineY + 9.5);

  return lineY + 12;
}

/**
 * Ensures every page in the document has the top accent stripe and bottom two-tone curved wave graphic.
 */
export function finalizeUTPdfChrome(doc: jsPDF) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  const waveData = getUTBottomWaveDataUrl();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    drawUTTopBar(doc);
    if (waveData) {
      doc.addImage(waveData, 'PNG', 0, 277, 210, 20, undefined, 'FAST');
    }
  }
}

/**
 * Formats a clean signature date in Indonesian or British English (e.g. `18 Desember 2026` / `18 December 2026`).
 */
export function formatUTSignatureDate(isEn: boolean): string {
  return new Date().toLocaleDateString(isEn ? 'en-GB' : 'id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const KHS_RELEASE_DATES: Record<number, { id: string; en: string }> = {
  1: { id: '5 Februari 2025', en: '5 February 2025' },
  2: { id: '6 Agustus 2025', en: '6 August 2025' },
  3: { id: '27 Januari 2026', en: '27 January 2026' },
  4: { id: '5 Agustus 2026', en: '5 August 2026' },
  5: { id: '6 Januari 2027', en: '6 January 2027' },
};

/**
 * Returns the fixed official release date for KHS Semesters 1–5, falling back to current date for others.
 */
export function formatUTKhsDate(semester: number | string, isEn: boolean): string {
  const semNum = Number(semester);
  const mapped = KHS_RELEASE_DATES[semNum];
  if (mapped) return isEn ? mapped.en : mapped.id;
  return formatUTSignatureDate(isEn);
}

/**
 * Formats a clean, localised Faculty label for the rounded student identity card and profile badges.
 */
export function formatFacultyDisplay(faculty: string | undefined, isEn: boolean): string {
  if (!faculty) {
    return isEn
      ? 'FST (Faculty of Science & Technology)'
      : 'FST (Fakultas Sains dan Teknologi)';
  }
  if (isEn) {
    const norm = faculty.trim();
    if (/sains dan teknologi|\bfst\b/i.test(norm)) return 'FST (Faculty of Science & Technology)';
    if (/ekonomi|\bfeb\b|\bfe\b/i.test(norm)) return 'FEB (Faculty of Economics & Business)';
    if (/hukum|sosial|politik|\bfhisip\b/i.test(norm)) {
      return 'FHISIP (Faculty of Law, Social & Political Sciences)';
    }
    if (/keguruan|ilmu pendidikan|\bfkip\b/i.test(norm)) {
      return 'FKIP (Faculty of Teacher Training & Education)';
    }
    if (/pascasarjana|\bsps\b/i.test(norm)) return 'School of Postgraduate Studies';
  }
  return faculty;
}

/**
 * Formats a clean, localised Study Programme label.
 */
export function formatStudyProgramDisplay(programStudy: string | undefined, isEn: boolean): string {
  if (!programStudy) {
    return isEn ? 'B.Sc. Information Systems' : 'S1 Sistem Informasi';
  }
  if (isEn) {
    const trimmed = programStudy.trim();
    if (/^s1\s+sistem informasi$/i.test(trimmed) || /^sistem informasi$/i.test(trimmed)) {
      return 'B.Sc. Information Systems';
    }
    return trimmed
      .replace(/\bsistem informasi\b/gi, 'Information Systems')
      .replace(/\bteknik informatika\b/gi, 'Informatics Engineering')
      .replace(/\bmanajemen\b/gi, 'Management')
      .replace(/\bakuntansi\b/gi, 'Accounting')
      .replace(/\bekonomi pembangunan\b/gi, 'Development Economics')
      .replace(/\bilmu hukum\b/gi, 'Law')
      .replace(/\bilmu komunikasi\b/gi, 'Communication Studies')
      .replace(/\bilmu pemerintahan\b/gi, 'Government Studies')
      .replace(/\badministrasi bisnis\b/gi, 'Business Administration')
      .replace(/\badministrasi publik\b/gi, 'Public Administration')
      .replace(/\bstatistika\b/gi, 'Statistics')
      .replace(/\bmatematika\b/gi, 'Mathematics')
      .replace(/\bteknologi pangan\b/gi, 'Food Technology')
      .replace(/\bsastra inggris\b/gi, 'English Literature')
      .replace(/\bpendidikan bahasa inggris\b/gi, 'English Language Education')
      .replace(/\bpendidikan matematika\b/gi, 'Mathematics Education');
  }
  return programStudy;
}

/**
 * Formats a UT academic year + numeric semester label:
 * 1-2 -> 2024/2025 (1) / (2)
 * 3-4 -> 2025/2026 (3) / (4)
 * 5-6 -> 2026/2027 (5) / (6)
 * 7-8 -> 2027/2028 (7) / (8)
 */
export function formatUTSemesterDisplay(semester: number | string | undefined): string {
  const semNum = Math.max(1, Number(semester) || 1);
  const yearOffset = Math.floor((semNum - 1) / 2);
  const startYear = 2024 + yearOffset;
  return `${startYear}/${startYear + 1} (${semNum})`;
}

/**
 * Returns standard `autoTable` theme options matching the reference PDF table styling.
 */
export function getUTTableBaseOptions(): Partial<UserOptions> {
  return {
    theme: 'grid',
    headStyles: {
      fillColor: UT_COLORS.navy,
      textColor: UT_COLORS.white,
      font: 'helvetica',
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
      valign: 'middle',
      cellPadding: { top: 3.2, bottom: 3.2, left: 2.2, right: 2.2 },
      lineColor: [30, 74, 154],
      lineWidth: 0.2,
    },
    bodyStyles: {
      font: 'helvetica',
      fontSize: 8.3,
      textColor: UT_COLORS.slateText,
      valign: 'middle',
      cellPadding: { top: 2.8, bottom: 2.8, left: 2.2, right: 2.2 },
      lineColor: UT_COLORS.gridLine,
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255],
    },
    styles: {
      font: 'helvetica',
      overflow: 'linebreak',
      lineColor: UT_COLORS.gridLine,
      lineWidth: 0.25,
    },
    margin: { top: 18, left: 14, right: 14, bottom: 28 },
  };
}

/**
 * Convenience helper to apply the `#EFF6FF` bold `#0D337A` styling to an integrated summary footer row inside `body`.
 */
export function styleUTSummaryRowCell(data: any, summaryRowIndex: number) {
  if (data.section === 'body' && data.row.index === summaryRowIndex) {
    data.cell.styles.fillColor = UT_COLORS.totalBg;
    data.cell.styles.textColor = UT_COLORS.navy;
    data.cell.styles.fontStyle = 'bold';
    data.cell.styles.lineColor = UT_COLORS.cardBorder;
  }
}

/**
 * Renders a `jsPDF` autoTable cleanly with shared UT theme and custom overrides.
 */
export function runUTAutoTable(doc: jsPDF, options: UserOptions) {
  const base = getUTTableBaseOptions();
  const baseMargin = (base.margin ?? {}) as Record<string, number>;
  const customMargin =
    options.margin && typeof options.margin === 'object' ? (options.margin as Record<string, number>) : {};

  autoTable(doc, {
    ...base,
    ...options,
    headStyles: { ...base.headStyles, ...(options.headStyles || {}) },
    bodyStyles: { ...base.bodyStyles, ...(options.bodyStyles || {}) },
    styles: { ...base.styles, ...(options.styles || {}) },
    margin:
      typeof options.margin === 'number'
        ? options.margin
        : { ...baseMargin, ...customMargin },
  });
}
