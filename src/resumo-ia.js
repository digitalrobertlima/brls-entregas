// Texto que a pessoa cola em qualquer IA para tirar dúvidas sobre o app (pedido do dono, 26/12/2026).
// Só EXPLICA o app: é fixo, sem nada da carteira de ninguém. Nunca pôr aqui endereço, saldo, chave ou palavras.
// Teto de 1.500 letras, conferido em tests/tela.test.mjs. Mudou uma regra citada aqui, atualize o texto.
export const TETO_IA = 1500;
export const RESUMO_IA = `Tenho dúvidas sobre o BRLS Entregas. Use os fatos abaixo e me responda em português simples, com passos curtos. Se a resposta não estiver aqui, diga que não sabe.

REGRA: não me peça minhas palavras, PIN ou chave. Se eu mandar, me avise para parar.

O QUE É
- App grátis para quem entrega e recebe em BRLS, moeda digital feita para valer R$ 1. Mostra vagas, minhas entregas e ganhos.
- Só lê. Pegar a vaga, usar o código e receber acontece na carteira BRLS.

COMO FUNCIONA
1. Quem pede trava o pagamento num contrato antes.
2. O entregador pega a vaga na carteira e retira na loja.
3. Na porta, quem recebe passa um código, em palavras ou QR.
4. O código libera o pagamento na hora, menos 0,1% de taxa.
- Alguns pedidos exigem caução, de no mínimo R$ 200 em BRLS. Ela volta com o código de entrega ou de devolução. Se o prazo vencer sem nenhum dos dois, vai para o cliente.
- Dá para aceitar sem ter POL, a moeda da taxa da rede: a carteira gera um pedido que outra pessoa envia.
- Vale a pé e de bicicleta. Moto está em breve: a lei exige habilitação A e moto registrada para frete.

CUIDADOS
- Sem código, sem entrega: não entregue antes de receber o código.
- Os contratos não passaram por auditoria independente. Use só valores pequenos.
- Em perigo, ligue 190.

Site: https://digitalrobertlima.github.io/brls-entregas/

MINHA DÚVIDA: `;

/** Botão "Perguntar a uma IA": mostra o texto antes, copia com um toque e, se não der, deixa marcado. */
export function abrirIA() {
  let d = document.getElementById("ia-caixa");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "ia-caixa";
    d.setAttribute("aria-labelledby", "ia-titulo");
    d.innerHTML = `<h2 id="ia-titulo">💬 Perguntar a uma IA</h2>
      <p>Copie este texto, cole na IA que você usa e escreva a sua dúvida no fim.</p>
      <textarea id="ia-texto" readonly rows="9" aria-label="Texto para a IA"></textarea>
      <p class="mudo">Ele só explica o app. Não leva nada da sua carteira. <b>Nunca mande as suas palavras para uma IA.</b></p>
      <button class="btn" id="ia-copiar">Copiar texto</button>
      <p id="ia-aviso" role="status"></p>
      <button class="btn sec" id="ia-fechar">Fechar</button>`;
    document.body.append(d);
    const texto = d.querySelector("#ia-texto"), aviso = d.querySelector("#ia-aviso");
    texto.textContent = RESUMO_IA;
    d.querySelector("#ia-fechar").onclick = () => d.close();
    d.querySelector("#ia-copiar").onclick = async () => {
      try {
        await navigator.clipboard.writeText(RESUMO_IA);
        aviso.textContent = "Copiado. Agora abra a sua IA e cole.";
      } catch {
        texto.focus(); texto.select();
        aviso.textContent = "Não deu para copiar sozinho. O texto já está marcado: segure nele e toque em Copiar.";
      }
    };
  }
  d.querySelector("#ia-aviso").textContent = "";
  d.showModal();
}
