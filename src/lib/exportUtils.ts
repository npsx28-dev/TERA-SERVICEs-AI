import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const exportToCSV = (reservations: any[], filename: string) => {
  const headers = ['Guest', 'Service', 'Start Date', 'End Date', 'Status', 'Amount'];
  const csvContent = [
    headers.join(','),
    ...reservations.map(res => [
      res.guestName || 'N/A',
      res.serviceName || 'N/A',
      res.startDate,
      res.endDate,
      res.status,
      res.amount || 0
    ].join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
};

export const exportToPDF = (reservations: any[], filename: string) => {
  const doc = new jsPDF();
  doc.text('Reservations Report', 14, 15);
  autoTable(doc, {
    head: [['Guest', 'Service', 'Start Date', 'End Date', 'Status', 'Amount']],
    body: reservations.map(res => [
      res.guestName || 'N/A',
      res.serviceName || 'N/A',
      res.startDate,
      res.endDate,
      res.status,
      res.amount || 0
    ]),
    startY: 20
  });
  doc.save(`${filename}.pdf`);
};
