import { jsPDF } from "jspdf";

document.getElementById("fecharCaixaBtn").addEventListener("click", () => {
  const lancamentos = [
    { validador: "DIGICON", prefixo: "123", qtd: 10, valor: 50, motorista: "70029", data: new Date() },
    { validador: "PRODATA", prefixo: "456", qtd: 20, valor: 100, motorista: "6266", data: new Date() }
  ];

  const resumo = {
    totalAbastecido: 150,
    totalSangria: 20,
    valorCorrigido: 130
  };

  gerarRelatorioFechamento(lancamentos, resumo, "4144");
});

async function gerarRelatorioFechamento(lancamentos, resumo, matricula) {
  const doc = new jsPDF();

  // Logo - Exemplo comentado
  // const img = new Image();
  // img.src = "assets/MOVE_BUSS_LOGO02.png";
  // doc.addImage(img, "PNG", 10, 10, 40, 20);

  doc.setFontSize(18);
  doc.text("RELATÓRIO DE FECHAMENTO DE CAIXA", 105, 40, { align: "center" });

  doc.setFontSize(12);
  doc.text(`Matrícula Recebedor: ${matricula}`, 14, 50);

  let y = 60;
  lancamentos.forEach((item, i) => {
    doc.setFontSize(12);
    doc.text(`Lançamento ${i+1}`, 14, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Validador:", 14, y); 
    doc.setFont("helvetica", "normal");
    doc.text(item.validador, 60, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Prefixo:", 14, y); 
    doc.setFont("helvetica", "normal");
    doc.text("55" + item.prefixo, 60, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Qtd Bordos:", 14, y); 
    doc.setFont("helvetica", "normal");
    doc.text(item.qtd.toString(), 60, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Valor:", 14, y); 
    doc.setFont("helvetica", "normal");
    doc.text("R$ " + item.valor.toFixed(2), 60, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Motorista:", 14, y); 
    doc.setFont("helvetica", "normal");
    doc.text(item.motorista, 60, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Data/Hora:", 14, y); 
    doc.setFont("helvetica", "normal");
    doc.text(new Date(item.data).toLocaleString("pt-BR"), 60, y);
    y += 10;
    doc.line(14, y, 195, y); 
    y += 10;
  });

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Resumo Final", 105, y, { align: "center" });
  y += 10;
  doc.setFont("helvetica", "normal");
  doc.text(`Total Abastecido: R$ ${resumo.totalAbastecido.toFixed(2)}`, 14, y);
  y += 8;
  doc.text(`Total Sangria: R$ ${resumo.totalSangria.toFixed(2)}`, 14, y);
  y += 8;
  doc.text(`Valor Corrigido: R$ ${resumo.valorCorrigido.toFixed(2)}`, 14, y);
  y += 8;
  doc.text(`Fechado em: ${new Date().toLocaleString("pt-BR")}`, 14, y);

  const hoje = new Date().toISOString().slice(0,10);
  doc.save(`${matricula}-${hoje}.pdf`);
}
