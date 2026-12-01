const PDFDocument = require('pdfkit');

function createShipmentDocument(shipment, formatMoney) {
  const document = new PDFDocument({ size: 'A4', margin: 56 });
  const paymentStatus = shipment.Payment?.status
    || (shipment.status === 'PAYMENT_FAILED' ? 'FAILED' : 'PENDING');
  const paymentStatusLabels = {
    PAID: 'Concluído',
    FAILED: 'Não concluído',
    PENDING: 'Pendente'
  };
  const paidAt = shipment.Payment?.paidAt || shipment.Payment?.updatedAt;

  document
    .fontSize(20)
    .fillColor('#152b45')
    .text('DOCUMENTO DEMONSTRATIVO DE EXPEDIÇÃO');
  document.moveDown(0.5);
  document
    .fontSize(10)
    .fillColor('#9b1c1c')
    .text('Sem validade fiscal. Este documento não é uma Nota Fiscal Eletrônica (NF-e).');
  document.moveDown();

  document.fontSize(11).fillColor('#111111');
  document.text(`Referência da expedição: ${shipment.reference}`);
  document.text(`Destinatário: ${shipment.destinationNameSnapshot}`);
  document.text(`Situação do pagamento: ${paymentStatusLabels[paymentStatus] || 'Não confirmado'}`);
  if (paymentStatus === 'PAID' && paidAt) {
    document.text(`Data de confirmação: ${new Date(paidAt).toLocaleString('pt-BR')}`);
  }
  document.text(`Data do documento: ${new Date(shipment.createdAt || Date.now()).toLocaleString('pt-BR')}`);
  document.moveDown();

  const columns = [
    { title: 'Produto / SKU', x: 56, width: 270, align: 'left' },
    { title: 'Qtd.', x: 326, width: 48, align: 'right' },
    { title: 'Unitário', x: 374, width: 78, align: 'right' },
    { title: 'Subtotal', x: 452, width: 87, align: 'right' }
  ];
  const drawHeader = () => {
    const headerY = document.y;
    document.font('Helvetica-Bold');
    columns.forEach((column) => {
      document.text(column.title, column.x, headerY, {
        width: column.width,
        align: column.align
      });
    });
    document.y = headerY + 18;
    document.moveTo(56, document.y).lineTo(539, document.y).stroke('#9aa8b8');
    document.y += 8;
  };
  const drawRow = (values, bold = false) => {
    let rowY = document.y;
    const productHeight = document.heightOfString(values[0], { width: columns[0].width });
    const rowHeight = Math.max(22, productHeight);
    if (rowY + rowHeight > document.page.height - document.page.margins.bottom) {
      document.addPage();
      drawHeader();
      rowY = document.y;
    }

    document.font(bold ? 'Helvetica-Bold' : 'Helvetica');
    values.forEach((value, index) => {
      document.text(String(value), columns[index].x, rowY, {
        width: columns[index].width,
        align: columns[index].align
      });
    });
    document.y = rowY + rowHeight;
  };

  drawHeader();

  for (const item of shipment.items) {
    drawRow([
      `${item.nameSnapshot} (${item.skuSnapshot})`,
      item.quantity,
      formatMoney(item.unitPriceCents),
      formatMoney(item.subtotalCents)
    ]);
  }

  document.moveDown();
  document.font('Helvetica-Bold').fontSize(13);
  document.text(`Valor total da expedição: ${formatMoney(shipment.totalCents)}`, { align: 'right' });
  document.moveDown(2);
  document.font('Helvetica').fontSize(9).fillColor('#5b6470');
  document.text(
    'Este documento foi gerado localmente pelo K-SENSE LOGISTICS para fins demonstrativos. Ele não comprova recolhimento de tributos nem substitui uma NF-e. Para obter documento fiscal válido, solicite-o ao vendedor responsável.'
  );
  document.end();
  return document;
}

module.exports = { createShipmentDocument };
