import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { TableData, GuestData } from '@/types';
import type { Dictionary } from '@/i18n/config';

// Helper to format names into 1 or 2 lines
function formatGuestNameLines(name: string): { line1: string; line2?: string } {
  const clean = name.trim();
  const words = clean.split(/\s+/).filter(Boolean);

  if (words.length === 0) return { line1: '' };
  if (words.length === 1) {
    return { line1: words[0] };
  }
  if (words.length === 2) {
    return { line1: words[0], line2: words[1] };
  }

  const mid = Math.ceil(words.length / 2);
  const l1 = words.slice(0, mid).join(' ');
  const l2 = words.slice(mid).join(' ');

  return { line1: l1, line2: l2 };
}

export async function exportToPDF(
  canvasElementId: string,
  tables: TableData[],
  guests: GuestData[],
  labels: Dictionary['pdf']
) {
  const title = labels.title;
  try {
    // 1. Initialize Landscape A4 PDF: 297mm x 210mm
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = 297;
    const pageHeight = 210;
    const margin = 12;

    // --- PAGE 1: Ultra-HD Visual Floor Plan ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(15, 23, 42);
    pdf.text(title, margin, 16);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(100, 116, 139);
    const seatedCount = guests.filter((g) => g.tableId).length;
    pdf.text(
      labels.summary(
        tables.length,
        seatedCount,
        guests.length,
        new Date().toLocaleDateString(labels.dateLocale, { day: '2-digit', month: 'long', year: 'numeric' })
      ),
      margin,
      23
    );

    if (tables.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      tables.forEach((t) => {
        const radius = Math.max(100, 75 + t.seats * 4.5);
        minX = Math.min(minX, t.x - radius);
        maxX = Math.max(maxX, t.x + radius);
        minY = Math.min(minY, t.y - radius);
        maxY = Math.max(maxY, t.y + radius);
      });

      const padding = 80;
      minX -= padding;
      minY -= padding;
      maxX += padding;
      maxY += padding;

      const planWidth = Math.max(800, maxX - minX);
      const planHeight = Math.max(500, maxY - minY);

      // Create an off-screen container with crisp styling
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
      mainSvg.style.shapeRendering = 'geometricPrecision';
      mainSvg.style.textRendering = 'geometricPrecision';

      tables.forEach((table) => {
        const tableGroup = document.createElementNS(svgNamespace, 'g');
        const tx = table.x - minX;
        const ty = table.y - minY;
        tableGroup.setAttribute('transform', `translate(${tx}, ${ty})`);

        const chairRadius = 25;
        const tableGuests = guests.filter((g) => g.tableId === table.id);

        if (table.type === 'ROUND') {
          const baseRadius = Math.max(72, 62 + table.seats * 3.8);
          const chairDistance = baseRadius + 35;

          // Table base circle
          const circle = document.createElementNS(svgNamespace, 'circle');
          circle.setAttribute('r', `${baseRadius}`);
          circle.setAttribute('fill', '#FFFFFF');
          circle.setAttribute('stroke', '#94A3B8');
          circle.setAttribute('stroke-width', '3');
          tableGroup.appendChild(circle);

          // Table label
          const text = document.createElementNS(svgNamespace, 'text');
          text.setAttribute('y', '-7');
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('dominant-baseline', 'central');
          text.setAttribute('font-size', '16');
          text.setAttribute('font-weight', 'bold');
          text.setAttribute('fill', '#0F172A');
          text.setAttribute('font-family', 'sans-serif');
          text.textContent = table.name;
          tableGroup.appendChild(text);

          const subtext = document.createElementNS(svgNamespace, 'text');
          subtext.setAttribute('y', '14');
          subtext.setAttribute('text-anchor', 'middle');
          subtext.setAttribute('dominant-baseline', 'central');
          subtext.setAttribute('font-size', '12');
          subtext.setAttribute('font-weight', '600');
          subtext.setAttribute('fill', '#64748B');
          subtext.setAttribute('font-family', 'sans-serif');
          subtext.textContent = labels.seats(table.seats);
          tableGroup.appendChild(subtext);

          // Chairs for Round Table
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
            chairCircle.setAttribute('stroke-width', guestAtSeat ? '3' : '2');
            tableGroup.appendChild(chairCircle);

            if (guestAtSeat) {
              const lines = formatGuestNameLines(guestAtSeat.name);
              if (lines.line2) {
                const t1 = document.createElementNS(svgNamespace, 'text');
                t1.setAttribute('x', `${cx}`);
                t1.setAttribute('y', `${cy - 6}`);
                t1.setAttribute('text-anchor', 'middle');
                t1.setAttribute('dominant-baseline', 'central');
                t1.setAttribute('font-size', '10.5');
                t1.setAttribute('font-weight', '900');
                t1.setAttribute('fill', '#0F172A');
                t1.setAttribute('font-family', 'sans-serif');
                t1.textContent = lines.line1.toUpperCase();
                tableGroup.appendChild(t1);

                const t2 = document.createElementNS(svgNamespace, 'text');
                t2.setAttribute('x', `${cx}`);
                t2.setAttribute('y', `${cy + 6}`);
                t2.setAttribute('text-anchor', 'middle');
                t2.setAttribute('dominant-baseline', 'central');
                t2.setAttribute('font-size', '10');
                t2.setAttribute('font-weight', '700');
                t2.setAttribute('fill', '#334155');
                t2.setAttribute('font-family', 'sans-serif');
                t2.textContent = lines.line2.toUpperCase();
                tableGroup.appendChild(t2);
              } else {
                const t1 = document.createElementNS(svgNamespace, 'text');
                t1.setAttribute('x', `${cx}`);
                t1.setAttribute('y', `${cy}`);
                t1.setAttribute('text-anchor', 'middle');
                t1.setAttribute('dominant-baseline', 'central');
                t1.setAttribute('font-size', '11.5');
                t1.setAttribute('font-weight', '900');
                t1.setAttribute('fill', '#0F172A');
                t1.setAttribute('font-family', 'sans-serif');
                t1.textContent = lines.line1.toUpperCase();
                tableGroup.appendChild(t1);
              }
            } else {
              const chairText = document.createElementNS(svgNamespace, 'text');
              chairText.setAttribute('x', `${cx}`);
              chairText.setAttribute('y', `${cy}`);
              chairText.setAttribute('text-anchor', 'middle');
              chairText.setAttribute('dominant-baseline', 'central');
              chairText.setAttribute('font-size', '12');
              chairText.setAttribute('font-weight', 'bold');
              chairText.setAttribute('fill', '#94A3B8');
              chairText.setAttribute('font-family', 'sans-serif');
              chairText.textContent = `${i + 1}`;
              tableGroup.appendChild(chairText);
            }
          }
        } else {
          // Rectangular table geometry
          let topCount = 0;
          let bottomCount = 0;
          let leftCount = 0;
          let rightCount = 0;

          if (table.seats === 2) {
            topCount = 2;
          } else if (table.seats <= 4) {
            topCount = Math.floor(table.seats / 2);
            bottomCount = table.seats - topCount;
          } else {
            leftCount = 1;
            rightCount = 1;
            const sideSeats = table.seats - 2;
            topCount = Math.ceil(sideSeats / 2);
            bottomCount = Math.floor(sideSeats / 2);
          }

          const tw = Math.max(140, Math.max(topCount, bottomCount) * 66 + 45);
          const th = table.seats === 2 ? 75 : 95;
          const chairOffset = 36;

          const rect = document.createElementNS(svgNamespace, 'rect');
          rect.setAttribute('x', `${-tw / 2}`);
          rect.setAttribute('y', `${-th / 2}`);
          rect.setAttribute('width', `${tw}`);
          rect.setAttribute('height', `${th}`);
          rect.setAttribute('rx', '10');
          rect.setAttribute('fill', '#FFFFFF');
          rect.setAttribute('stroke', '#94A3B8');
          rect.setAttribute('stroke-width', '3');
          tableGroup.appendChild(rect);

          const text = document.createElementNS(svgNamespace, 'text');
          text.setAttribute('y', '-7');
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('dominant-baseline', 'central');
          text.setAttribute('font-size', '16');
          text.setAttribute('font-weight', 'bold');
          text.setAttribute('fill', '#0F172A');
          text.setAttribute('font-family', 'sans-serif');
          text.textContent = table.name;
          tableGroup.appendChild(text);

          const subtext = document.createElementNS(svgNamespace, 'text');
          subtext.setAttribute('y', '14');
          subtext.setAttribute('text-anchor', 'middle');
          subtext.setAttribute('dominant-baseline', 'central');
          subtext.setAttribute('font-size', '12');
          subtext.setAttribute('font-weight', '600');
          subtext.setAttribute('fill', '#64748B');
          subtext.setAttribute('font-family', 'sans-serif');
          subtext.textContent = labels.seats(table.seats);
          tableGroup.appendChild(subtext);

          // Calculate rectangular chairs
          const rectChairs: Array<{ index: number; x: number; y: number }> = [];
          let seatIdx = 0;

          // Top chairs
          for (let i = 0; i < topCount; i++) {
            const spacing = tw / (topCount + 1);
            rectChairs.push({
              index: seatIdx++,
              x: -tw / 2 + spacing * (i + 1),
              y: -th / 2 - chairOffset,
            });
          }
          // Right chair
          if (rightCount > 0) {
            rectChairs.push({
              index: seatIdx++,
              x: tw / 2 + chairOffset,
              y: 0,
            });
          }
          // Bottom chairs
          for (let i = 0; i < bottomCount; i++) {
            const spacing = tw / (bottomCount + 1);
            rectChairs.push({
              index: seatIdx++,
              x: tw / 2 - spacing * (i + 1),
              y: th / 2 + chairOffset,
            });
          }
          // Left chair
          if (leftCount > 0) {
            rectChairs.push({
              index: seatIdx++,
              x: -tw / 2 - chairOffset,
              y: 0,
            });
          }

          // Render rectangular chairs
          rectChairs.forEach((chair) => {
            const guestAtSeat = tableGuests.find((g) => g.seatIndex === chair.index);

            const chairCircle = document.createElementNS(svgNamespace, 'circle');
            chairCircle.setAttribute('cx', `${chair.x}`);
            chairCircle.setAttribute('cy', `${chair.y}`);
            chairCircle.setAttribute('r', `${chairRadius}`);
            chairCircle.setAttribute('fill', guestAtSeat ? '#FFFFFF' : '#F8FAFC');
            chairCircle.setAttribute(
              'stroke',
              guestAtSeat ? guestAtSeat.group?.color || '#3B82F6' : '#CBD5E1'
            );
            chairCircle.setAttribute('stroke-width', guestAtSeat ? '3' : '2');
            tableGroup.appendChild(chairCircle);

            if (guestAtSeat) {
              const lines = formatGuestNameLines(guestAtSeat.name);
              if (lines.line2) {
                const t1 = document.createElementNS(svgNamespace, 'text');
                t1.setAttribute('x', `${chair.x}`);
                t1.setAttribute('y', `${chair.y - 6}`);
                t1.setAttribute('text-anchor', 'middle');
                t1.setAttribute('dominant-baseline', 'central');
                t1.setAttribute('font-size', '10.5');
                t1.setAttribute('font-weight', '900');
                t1.setAttribute('fill', '#0F172A');
                t1.setAttribute('font-family', 'sans-serif');
                t1.textContent = lines.line1.toUpperCase();
                tableGroup.appendChild(t1);

                const t2 = document.createElementNS(svgNamespace, 'text');
                t2.setAttribute('x', `${chair.x}`);
                t2.setAttribute('y', `${chair.y + 6}`);
                t2.setAttribute('text-anchor', 'middle');
                t2.setAttribute('dominant-baseline', 'central');
                t2.setAttribute('font-size', '10');
                t2.setAttribute('font-weight', '700');
                t2.setAttribute('fill', '#334155');
                t2.setAttribute('font-family', 'sans-serif');
                t2.textContent = lines.line2.toUpperCase();
                tableGroup.appendChild(t2);
              } else {
                const t1 = document.createElementNS(svgNamespace, 'text');
                t1.setAttribute('x', `${chair.x}`);
                t1.setAttribute('y', `${chair.y}`);
                t1.setAttribute('text-anchor', 'middle');
                t1.setAttribute('dominant-baseline', 'central');
                t1.setAttribute('font-size', '11.5');
                t1.setAttribute('font-weight', '900');
                t1.setAttribute('fill', '#0F172A');
                t1.setAttribute('font-family', 'sans-serif');
                t1.textContent = lines.line1.toUpperCase();
                tableGroup.appendChild(t1);
              }
            } else {
              const chairText = document.createElementNS(svgNamespace, 'text');
              chairText.setAttribute('x', `${chair.x}`);
              chairText.setAttribute('y', `${chair.y}`);
              chairText.setAttribute('text-anchor', 'middle');
              chairText.setAttribute('dominant-baseline', 'central');
              chairText.setAttribute('font-size', '12');
              chairText.setAttribute('font-weight', 'bold');
              chairText.setAttribute('fill', '#94A3B8');
              chairText.setAttribute('font-family', 'sans-serif');
              chairText.textContent = `${chair.index + 1}`;
              tableGroup.appendChild(chairText);
            }
          });
        }

        mainSvg.appendChild(tableGroup);
      });

      exportContainer.appendChild(mainSvg);
      document.body.appendChild(exportContainer);

      try {
        // Ultra-High-Definition capture at 3.5x scale
        const canvasCapture = await html2canvas(exportContainer, {
          scale: 3.5,
          useCORS: true,
          backgroundColor: '#FFFFFF',
          logging: false,
          imageTimeout: 0,
        });

        const imgData = canvasCapture.toDataURL('image/png');

        const maxImgWidth = pageWidth - margin * 2;
        const maxImgHeight = pageHeight - 36;
        const imgRatio = canvasCapture.width / canvasCapture.height;

        let renderWidth = maxImgWidth;
        let renderHeight = renderWidth / imgRatio;

        if (renderHeight > maxImgHeight) {
          renderHeight = maxImgHeight;
          renderWidth = renderHeight * imgRatio;
        }

        const imgX = margin + (maxImgWidth - renderWidth) / 2;
        const imgY = 28;

        pdf.addImage(imgData, 'PNG', imgX, imgY, renderWidth, renderHeight, undefined, 'FAST');
      } finally {
        document.body.removeChild(exportContainer);
      }
    } else {
      pdf.setFontSize(12);
      pdf.setTextColor(148, 163, 184);
      pdf.text(labels.noTables, margin, 40);
    }

    // --- PAGE 2+: Structured Guest Breakdown by Table ---
    if (tables.length > 0) {
      pdf.addPage('a4', 'landscape');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(17);
      pdf.setTextColor(15, 23, 42);
      pdf.text(labels.detailTitle, margin, 16);

      const cols = 3;
      const colWidth = (pageWidth - margin * 2 - (cols - 1) * 8) / cols;
      let currentX = margin;
      let currentY = 24;
      let colIndex = 0;

      tables.forEach((table) => {
        const tableGuests = guests.filter((g) => g.tableId === table.id);
        const cardHeight = 13 + Math.max(table.seats, tableGuests.length) * 6 + 4;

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

        // Draw Table Card
        pdf.setDrawColor(203, 213, 225);
        pdf.setFillColor(248, 250, 252);
        pdf.roundedRect(currentX, currentY, colWidth, cardHeight, 2.5, 2.5, 'FD');

        // Header
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(15, 23, 42);
        pdf.text(
          `${table.name} (${tableGuests.length}/${table.seats})`,
          currentX + 4.5,
          currentY + 6
        );

        // Guest Seats
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);

        for (let s = 0; s < table.seats; s++) {
          const guestAtSeat = tableGuests.find((g) => g.seatIndex === s);
          const yPos = currentY + 12 + s * 6;

          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(148, 163, 184);
          pdf.text(labels.seat(s + 1), currentX + 4.5, yPos);

          pdf.setFont('helvetica', 'normal');
          if (guestAtSeat) {
            pdf.setTextColor(30, 41, 59);
            pdf.text(guestAtSeat.name, currentX + 21, yPos);
            if (guestAtSeat.group?.name) {
              pdf.setTextColor(100, 116, 139);
              pdf.setFontSize(7.5);
              pdf.text(`[${guestAtSeat.group.name}]`, currentX + colWidth - 3.5, yPos, {
                align: 'right',
              });
              pdf.setFontSize(9);
            }
          } else {
            pdf.setTextColor(203, 213, 225);
            pdf.text(labels.empty, currentX + 21, yPos);
          }
        }

        currentY += cardHeight + 6.5;
      });
    }

    pdf.save(labels.fileName(new Date().toISOString().slice(0, 10)));
    return true;
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  }
}
