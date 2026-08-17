import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { TableData, GuestData } from '@/types';

// Helper to format names into 1 or 2 lines
function formatGuestNameLines(name: string): { line1: string; line2?: string } {
  const clean = name.trim();
  const words = clean.split(/\s+/).filter(Boolean);

  if (words.length === 0) return { line1: '' };
  if (words.length === 1) {
    const w = words[0];
    return { line1: w.length > 10 ? `${w.slice(0, 9)}.` : w };
  }
  if (words.length === 2) {
    const w1 = words[0].length > 9 ? `${words[0].slice(0, 8)}.` : words[0];
    const w2 = words[1].length > 9 ? `${words[1].slice(0, 8)}.` : words[1];
    return { line1: w1, line2: w2 };
  }

  const mid = Math.ceil(words.length / 2);
  let l1 = words.slice(0, mid).join(' ');
  let l2 = words.slice(mid).join(' ');

  if (l1.length > 10) l1 = `${l1.slice(0, 9)}.`;
  if (l2.length > 10) l2 = `${l2.slice(0, 9)}.`;

  return { line1: l1, line2: l2 };
}

export async function exportToPDF(
  canvasElementId: string,
  tables: TableData[],
  guests: GuestData[],
  title: string = 'Distribución de Mesas - Boda'
) {
  try {
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = 297;
    const pageHeight = 210;
    const margin = 12;

    // --- PAGE 1: Visual Floor Plan ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(30, 41, 59);
    pdf.text(title, margin, 16);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(100, 116, 139);
    const seatedCount = guests.filter((g) => g.tableId).length;
    pdf.text(
      `Total Mesas: ${tables.length}  |  Invitados Sentados: ${seatedCount} de ${guests.length}  |  Fecha: ${new Date().toLocaleDateString()}`,
      margin,
      22
    );

    if (tables.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      tables.forEach((t) => {
        const radius = Math.max(90, 65 + t.seats * 4);
        minX = Math.min(minX, t.x - radius);
        maxX = Math.max(maxX, t.x + radius);
        minY = Math.min(minY, t.y - radius);
        maxY = Math.max(maxY, t.y + radius);
      });

      const padding = 70;
      minX -= padding;
      minY -= padding;
      maxX += padding;
      maxY += padding;

      const planWidth = Math.max(700, maxX - minX);
      const planHeight = Math.max(450, maxY - minY);

      const exportContainer = document.createElement('div');
      exportContainer.style.position = 'fixed';
      exportContainer.style.left = '-9999px';
      exportContainer.style.top = '-9999px';
      exportContainer.style.width = `${planWidth}px`;
      exportContainer.style.height = `${planHeight}px`;
      exportContainer.style.backgroundColor = '#FFFFFF';
      exportContainer.style.overflow = 'hidden';
      exportContainer.className = 'canvas-grid';

      const svgNamespace = 'http://www.w3.org/2000/svg';
      const mainSvg = document.createElementNS(svgNamespace, 'svg');
      mainSvg.setAttribute('width', `${planWidth}`);
      mainSvg.setAttribute('height', `${planHeight}`);
      mainSvg.setAttribute('viewBox', `0 0 ${planWidth} ${planHeight}`);

      tables.forEach((table) => {
        const tableGroup = document.createElementNS(svgNamespace, 'g');
        const tx = table.x - minX;
        const ty = table.y - minY;
        tableGroup.setAttribute('transform', `translate(${tx}, ${ty})`);

        const chairRadius = 22;
        const baseRadius = Math.max(65, 55 + table.seats * 3.5);
        const chairDistance = baseRadius + 30;
        const tableGuests = guests.filter((g) => g.tableId === table.id);

        if (table.type === 'ROUND') {
          const circle = document.createElementNS(svgNamespace, 'circle');
          circle.setAttribute('r', `${baseRadius}`);
          circle.setAttribute('fill', '#FFFFFF');
          circle.setAttribute('stroke', '#94A3B8');
          circle.setAttribute('stroke-width', '2');
          tableGroup.appendChild(circle);

          const text = document.createElementNS(svgNamespace, 'text');
          text.setAttribute('y', '-6');
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('dominant-baseline', 'central');
          text.setAttribute('font-size', '14');
          text.setAttribute('font-weight', 'bold');
          text.setAttribute('fill', '#1E293B');
          text.textContent = table.name;
          tableGroup.appendChild(text);

          const subtext = document.createElementNS(svgNamespace, 'text');
          subtext.setAttribute('y', '12');
          subtext.setAttribute('text-anchor', 'middle');
          subtext.setAttribute('dominant-baseline', 'central');
          subtext.setAttribute('font-size', '11');
          subtext.setAttribute('fill', '#64748B');
          subtext.textContent = `${table.seats} sillas`;
          tableGroup.appendChild(subtext);

          for (let i = 0; i < table.seats; i++) {
            const angle = (2 * Math.PI * i) / table.seats - Math.PI / 2;
            const cx = chairDistance * Math.cos(angle);
            const cy = chairDistance * Math.sin(angle);
            const guestAtSeat = tableGuests.find((g) => g.seatIndex === i);

            const chairCircle = document.createElementNS(svgNamespace, 'circle');
            chairCircle.setAttribute('cx', `${cx}`);
            chairCircle.setAttribute('cy', `${cy}`);
            chairCircle.setAttribute('r', `${chairRadius}`);
            chairCircle.setAttribute('fill', guestAtSeat ? '#FFFFFF' : '#F8FAFC');
            chairCircle.setAttribute(
              'stroke',
              guestAtSeat ? guestAtSeat.group?.color || '#3B82F6' : '#CBD5E1'
            );
            chairCircle.setAttribute('stroke-width', guestAtSeat ? '2.5' : '1.5');
            tableGroup.appendChild(chairCircle);

            if (guestAtSeat) {
              const lines = formatGuestNameLines(guestAtSeat.name);
              if (lines.line2) {
                const t1 = document.createElementNS(svgNamespace, 'text');
                t1.setAttribute('x', `${cx}`);
                t1.setAttribute('y', `${cy - 5}`);
                t1.setAttribute('text-anchor', 'middle');
                t1.setAttribute('dominant-baseline', 'central');
                t1.setAttribute('font-size', '8');
                t1.setAttribute('font-weight', 'bold');
                t1.setAttribute('fill', '#0F172A');
                t1.textContent = lines.line1.toUpperCase();
                tableGroup.appendChild(t1);

                const t2 = document.createElementNS(svgNamespace, 'text');
                t2.setAttribute('x', `${cx}`);
                t2.setAttribute('y', `${cy + 5}`);
                t2.setAttribute('text-anchor', 'middle');
                t2.setAttribute('dominant-baseline', 'central');
                t2.setAttribute('font-size', '7.5');
                t2.setAttribute('font-weight', 'bold');
                t2.setAttribute('fill', '#334155');
                t2.textContent = lines.line2.toUpperCase();
                tableGroup.appendChild(t2);
              } else {
                const t1 = document.createElementNS(svgNamespace, 'text');
                t1.setAttribute('x', `${cx}`);
                t1.setAttribute('y', `${cy}`);
                t1.setAttribute('text-anchor', 'middle');
                t1.setAttribute('dominant-baseline', 'central');
                t1.setAttribute('font-size', '9');
                t1.setAttribute('font-weight', 'bold');
                t1.setAttribute('fill', '#0F172A');
                t1.textContent = lines.line1.toUpperCase();
                tableGroup.appendChild(t1);
              }
            } else {
              const chairText = document.createElementNS(svgNamespace, 'text');
              chairText.setAttribute('x', `${cx}`);
              chairText.setAttribute('y', `${cy}`);
              chairText.setAttribute('text-anchor', 'middle');
              chairText.setAttribute('dominant-baseline', 'central');
              chairText.setAttribute('font-size', '10');
              chairText.setAttribute('font-weight', 'bold');
              chairText.setAttribute('fill', '#94A3B8');
              chairText.textContent = `${i + 1}`;
              tableGroup.appendChild(chairText);
            }
          }
        } else {
          // Rectangular table
          const topCount = Math.ceil((table.seats - 2) / 2);
          const tw = Math.max(140, Math.max(topCount, 2) * 58 + 40);
          const th = 85;

          const rect = document.createElementNS(svgNamespace, 'rect');
          rect.setAttribute('x', `${-tw / 2}`);
          rect.setAttribute('y', `${-th / 2}`);
          rect.setAttribute('width', `${tw}`);
          rect.setAttribute('height', `${th}`);
          rect.setAttribute('rx', '8');
          rect.setAttribute('fill', '#FFFFFF');
          rect.setAttribute('stroke', '#94A3B8');
          rect.setAttribute('stroke-width', '2');
          tableGroup.appendChild(rect);

          const text = document.createElementNS(svgNamespace, 'text');
          text.setAttribute('y', '-6');
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('dominant-baseline', 'central');
          text.setAttribute('font-size', '14');
          text.setAttribute('font-weight', 'bold');
          text.setAttribute('fill', '#1E293B');
          text.textContent = table.name;
          tableGroup.appendChild(text);

          const subtext = document.createElementNS(svgNamespace, 'text');
          subtext.setAttribute('y', '12');
          subtext.setAttribute('text-anchor', 'middle');
          subtext.setAttribute('dominant-baseline', 'central');
          subtext.setAttribute('font-size', '11');
          subtext.setAttribute('fill', '#64748B');
          subtext.textContent = `${table.seats} sillas`;
          tableGroup.appendChild(subtext);
        }

        mainSvg.appendChild(tableGroup);
      });

      exportContainer.appendChild(mainSvg);
      document.body.appendChild(exportContainer);

      try {
        const canvasCapture = await html2canvas(exportContainer, {
          scale: 1.5,
          useCORS: true,
          backgroundColor: '#FFFFFF',
          logging: false,
        });

        const imgData = canvasCapture.toDataURL('image/jpeg', 0.92);

        const maxImgWidth = pageWidth - margin * 2;
        const maxImgHeight = pageHeight - 34;
        const imgRatio = canvasCapture.width / canvasCapture.height;

        let renderWidth = maxImgWidth;
        let renderHeight = renderWidth / imgRatio;

        if (renderHeight > maxImgHeight) {
          renderHeight = maxImgHeight;
          renderWidth = renderHeight * imgRatio;
        }

        const imgX = margin + (maxImgWidth - renderWidth) / 2;
        const imgY = 26;

        pdf.addImage(imgData, 'JPEG', imgX, imgY, renderWidth, renderHeight);
      } finally {
        document.body.removeChild(exportContainer);
      }
    } else {
      pdf.setFontSize(12);
      pdf.setTextColor(148, 163, 184);
      pdf.text('No hay mesas creadas en el plano todavía.', margin, 40);
    }

    // --- PAGE 2+: Structured Guest Breakdown by Table ---
    if (tables.length > 0) {
      pdf.addPage('a4', 'landscape');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(16);
      pdf.setTextColor(30, 41, 59);
      pdf.text('Listado Detallado de Mesas e Invitados', margin, 16);

      const cols = 3;
      const colWidth = (pageWidth - margin * 2 - (cols - 1) * 8) / cols;
      let currentX = margin;
      let currentY = 24;
      let colIndex = 0;

      tables.forEach((table) => {
        const tableGuests = guests.filter((g) => g.tableId === table.id);
        const cardHeight = 12 + Math.max(table.seats, tableGuests.length) * 5.5 + 4;

        if (currentY + cardHeight > pageHeight - margin) {
          colIndex++;
          if (colIndex >= cols) {
            pdf.addPage('a4', 'landscape');
            colIndex = 0;
            currentY = 24;
          } else {
            currentY = 24;
          }
          currentX = margin + colIndex * (colWidth + 8);
        }

        pdf.setDrawColor(203, 213, 225);
        pdf.setFillColor(248, 250, 252);
        pdf.roundedRect(currentX, currentY, colWidth, cardHeight, 2, 2, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10.5);
        pdf.setTextColor(15, 23, 42);
        pdf.text(
          `${table.name} (${tableGuests.length}/${table.seats})`,
          currentX + 4,
          currentY + 5.5
        );

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);

        for (let s = 0; s < table.seats; s++) {
          const guestAtSeat = tableGuests.find((g) => g.seatIndex === s);
          const yPos = currentY + 11 + s * 5.5;

          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(148, 163, 184);
          pdf.text(`Silla ${s + 1}:`, currentX + 4, yPos);

          pdf.setFont('helvetica', 'normal');
          if (guestAtSeat) {
            pdf.setTextColor(30, 41, 59);
            pdf.text(guestAtSeat.name, currentX + 20, yPos);
            if (guestAtSeat.group?.name) {
              pdf.setTextColor(100, 116, 139);
              pdf.setFontSize(7);
              pdf.text(`[${guestAtSeat.group.name}]`, currentX + colWidth - 3, yPos, {
                align: 'right',
              });
              pdf.setFontSize(8.5);
            }
          } else {
            pdf.setTextColor(203, 213, 225);
            pdf.text('(Vacío)', currentX + 20, yPos);
          }
        }

        currentY += cardHeight + 6;
      });
    }

    pdf.save(`distribucion-mesas-boda-${new Date().toISOString().slice(0, 10)}.pdf`);
    return true;
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  }
}
