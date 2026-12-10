/**
 * Geração de PDF vetorial (texto real, selecionável e pesquisável).
 * Este módulo é pesado (jsPDF) e deve ser carregado sob demanda:
 *   const { downloadReportPdf } = await import('@/lib/pdf');
 *
 * Como o conteúdo é desenhado como texto (e não como HTML/innerHTML),
 * não há risco de XSS a partir dos dados do relatório.
 */
import { jsPDF } from 'jspdf';
import { autoTable, type UserOptions } from 'jspdf-autotable';
import type { MaintenanceReportPart, ReportWithParts } from './types';
import { formatDate, formatNumber, formatTime, slugify, todayIso } from './utils';

// Identidade visual Mundial
const RED: [number, number, number] = [211, 0, 28];
const INK: [number, number, number] = [27, 23, 27];
const MUTED: [number, number, number] = [95, 103, 104];
const LINE: [number, number, number] = [231, 228, 231];
const SOFT: [number, number, number] = [247, 246, 247];

const MARGIN = 14;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN * 2;

type Doc = jsPDF & { lastAutoTable?: { finalY: number } };

let logoCache: Promise<string | null> | null = null;
function loadLogo(): Promise<string | null> {
  logoCache ??= fetch('/logo.png')
    .then((r) => (r.ok ? r.blob() : null))
    .then(
      (blob) =>
        blob &&
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        }),
    )
    .catch(() => null);
  return logoCache;
}

const v = (value?: string | number | null) => (value === null || value === undefined || value === '' ? '—' : String(value));

function lastY(doc: Doc, fallback: number) {
  return doc.lastAutoTable?.finalY ?? fallback;
}

function ensureSpace(doc: Doc, y: number, needed: number) {
  if (y + needed > PAGE_H - 20) {
    doc.addPage();
    return 20;
  }
  return y;
}

function sectionTitle(doc: Doc, y: number, number: number, title: string) {
  y = ensureSpace(doc, y, 18);
  doc.setFillColor(...RED);
  doc.rect(MARGIN, y, 1.4, 5.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...INK);
  doc.text(`${number}. ${title.toUpperCase()}`, MARGIN + 4, y + 4.1);
  return y + 8;
}

const baseTable: Partial<UserOptions> = {
  margin: { left: MARGIN, right: MARGIN, top: 20, bottom: 18 },
  theme: 'grid',
  styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.2, textColor: INK, lineColor: LINE, lineWidth: 0.2, overflow: 'linebreak' },
  headStyles: { fillColor: SOFT, textColor: INK, fontStyle: 'bold', lineColor: LINE },
  alternateRowStyles: { fillColor: [252, 251, 252] },
};

function keyValueTable(doc: Doc, y: number, rows: [string, string, string, string][]) {
  autoTable(doc, {
    ...baseTable,
    startY: y,
    body: rows,
    columnStyles: {
      0: { fontStyle: 'bold', textColor: MUTED, cellWidth: 36, fillColor: SOFT },
      1: { cellWidth: CONTENT_W / 2 - 36 },
      2: { fontStyle: 'bold', textColor: MUTED, cellWidth: 36, fillColor: SOFT },
    },
    alternateRowStyles: {},
  });
  return lastY(doc, y) + 7;
}

function emptyNote(doc: Doc, y: number, text: string) {
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(text, MARGIN + 1, y + 3);
  return y + 10;
}

function partsTable(doc: Doc, y: number, parts: MaintenanceReportPart[], empty: string) {
  if (parts.length === 0) return emptyNote(doc, y, empty);
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [['Nº Máquina', 'Fig.', 'Item', 'Qtd.', 'Descrição']],
    body: parts.map((p) => [v(p.machine_number), v(p.fig), v(p.item), v(formatNumber(p.quantity)), v(p.description)]),
    columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 18 }, 2: { cellWidth: 18 }, 3: { cellWidth: 14, halign: 'center' } },
  });
  return lastY(doc, y) + 7;
}

function drawHeader(doc: Doc, logo: string | null, title: string, subtitle: string) {
  doc.setFillColor(...RED);
  doc.rect(0, 0, PAGE_W, 2.5, 'F');
  if (logo) doc.addImage(logo, 'PNG', MARGIN - 2, 6, 16, 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...INK);
  doc.text(title, MARGIN + 17, 13.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(subtitle, MARGIN + 17, 19);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 26, PAGE_W - MARGIN, 26);
}

function drawReport(doc: Doc, { report, parts }: ReportWithParts, logo: string | null) {
  drawHeader(doc, logo, 'BOLETIM DE MANUTENÇÃO', 'Mundial S.A. · Formulário de manutenção de máquinas');

  // Selo com número e tipo
  const badge = `Nº ${v(report.report_number)}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  const badgeW = doc.getTextWidth(badge) + 8;
  doc.setFillColor(...RED);
  doc.roundedRect(PAGE_W - MARGIN - badgeW, 8, badgeW, 7.5, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(badge, PAGE_W - MARGIN - badgeW / 2, 13, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(`${report.report_type === 'chamado' ? 'Chamado' : 'Rotina'} · ${formatDate(report.date)}`, PAGE_W - MARGIN, 20, { align: 'right' });

  let y = 33;
  y = sectionTitle(doc, y, 1, 'Dados do cliente');
  y = keyValueTable(doc, y, [
    ['Cliente', v(report.client_name), 'Contato', v(report.client_contact)],
    ['Telefone', v(report.client_phone), 'Endereço', v(report.client_address)],
    ['Cidade', v(report.client_city), 'Estado', v(report.client_state)],
  ]);

  y = sectionTitle(doc, y, 2, 'Dados do serviço');
  y = keyValueTable(doc, y, [
    ['Data', formatDate(report.date) || '—', 'Responsável', v(report.responsible)],
    ['Início', v(formatTime(report.start_time)), 'Término', v(formatTime(report.end_time))],
    ['Produto', v(report.produto), 'Ordem de produção', v(report.ordem_producao)],
    ['Ordem de venda', v(report.ordem_venda), 'Lote', v(report.lote)],
  ]);
  if (report.observations?.trim()) {
    autoTable(doc, {
      ...baseTable,
      startY: y - 5,
      head: [['Serviço realizado']],
      body: [[report.observations.trim()]],
    });
    y = lastY(doc, y) + 7;
  }

  y = sectionTitle(doc, y, 3, 'Itens de manutenção');
  if (report.line_items.length === 0) {
    y = emptyNote(doc, y, 'Nenhum item registrado.');
  } else {
    autoTable(doc, {
      ...baseTable,
      startY: y,
      head: [['Tipo máquina', 'Nº máquina', 'Nº patrimônio', 'Produto / qtd.', 'Material / acab.', 'Onde aplicado']],
      body: report.line_items.map((i) => [
        v(i.tipo_maquina), v(i.numero_maquina), v(i.numero_patrimonio),
        v(i.produto_quantidade_aplicada), v(i.material_acabamento), v(i.material_onde_aplicado),
      ]),
    });
    y = lastY(doc, y) + 7;
  }

  y = sectionTitle(doc, y, 4, 'Peças a serem substituídas');
  y = partsTable(doc, y, parts.parts1, 'Nenhuma peça a substituir.');
  y = sectionTitle(doc, y, 5, 'Peças substituídas');
  y = partsTable(doc, y, parts.parts2, 'Nenhuma peça substituída.');

  // Campos de assinatura
  y = ensureSpace(doc, y + 6, 26);
  const colW = (CONTENT_W - 12) / 3;
  ['Visto técnico', 'Visto cliente', 'Visto responsável'].forEach((label, i) => {
    const x = MARGIN + i * (colW + 6);
    doc.setDrawColor(...MUTED);
    doc.setLineWidth(0.25);
    doc.line(x, y + 12, x + colW, y + 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label, x + colW / 2, y + 16.5, { align: 'center' });
  });
}

function drawFooters(doc: Doc, rightLabel: (page: number) => string) {
  const total = doc.getNumberOfPages();
  const printed = `Emitido em ${formatDate(todayIso())}`;
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, PAGE_H - 12, PAGE_W - MARGIN, PAGE_H - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(printed, MARGIN, PAGE_H - 7.5);
    doc.text(`${rightLabel(page)} · Página ${page} de ${total}`, PAGE_W - MARGIN, PAGE_H - 7.5, { align: 'right' });
  }
}

function newDoc(title: string): Doc {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true }) as Doc;
  doc.setProperties({ title, subject: 'Boletim de manutenção', creator: 'Relatórios · Mundial', author: 'Mundial S.A.' });
  return doc;
}

export async function downloadReportPdf(data: ReportWithParts) {
  const logo = await loadLogo();
  const number = data.report.report_number || formatDate(data.report.date);
  const doc = newDoc(`Relatório ${number}`);
  drawReport(doc, data, logo);
  drawFooters(doc, () => `Relatório Nº ${number}`);
  doc.save(`relatorio_${slugify(number) || 'sem_numero'}.pdf`);
}

export async function downloadMonthlyPdf(items: ReportWithParts[], label: string) {
  if (items.length === 0) return;
  const logo = await loadLogo();
  const doc = newDoc(`Relatórios — ${label}`);

  // Capa com índice
  drawHeader(doc, logo, `RELATÓRIO MENSAL — ${label.toUpperCase()}`, `${items.length} boletim(ns) de manutenção`);
  const chamados = items.filter((i) => i.report.report_type === 'chamado').length;
  autoTable(doc, {
    ...baseTable,
    startY: 33,
    head: [['Nº', 'Data', 'Tipo', 'Cliente', 'Cidade']],
    body: items.map(({ report }) => [
      v(report.report_number), formatDate(report.date), report.report_type === 'chamado' ? 'Chamado' : 'Rotina',
      v(report.client_name), v(report.client_city),
    ]),
    foot: [[`Total: ${items.length}`, '', `Rotina: ${items.length - chamados} · Chamado: ${chamados}`, '', '']],
    footStyles: { fillColor: SOFT, textColor: INK, fontStyle: 'bold' },
  });

  for (const item of items) {
    doc.addPage();
    drawReport(doc, item, logo);
  }
  drawFooters(doc, () => `Relatório mensal · ${label}`);
  doc.save(`relatorios_${slugify(label)}.pdf`);
}
