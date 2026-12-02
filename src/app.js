// =====================================================================
// BRLS Entregas — o app de quem entrega (e de quem quer começar a entregar).
// Mostra as vagas de entrega abertas, as suas entregas em andamento, quanto você já ganhou e como funciona.
// Pegar a vaga, mostrar o código, receber: tudo acontece na carteira BRLS, que abre direto na entrega
// certa. Este app só lê a blockchain: nunca pede as 12 palavras nem mexe em dinheiro.
// =====================================================================
import { ProvedorRotativo } from "./rpc.js";
import { Escrow } from "./escrow.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brls = (wei) => (Number(wei) / 1e18).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const curto = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const titulo = (d) => (String(d).split("\n")[0] || "Entrega").slice(0, 100);
const detalhes = (d) => String(d).split("\n").slice(1).join(" ").slice(0, 300);
const valida = (c) => /^0x[0-9a-fA-F]{40}$/.test(String(c || "").trim());

const RPCS = ["https://polygon.drpc.org", "https://rpc-mainnet.matic.quiknode.pro", "https://polygon.api.onfinality.io/public", "https://poly.api.pocket.network", "https://polygon-bor-rpc.publicnode.com"];
const IMPLANTACAO = "https://digitalrobertlima.github.io/xBRL/wallet/src/deployments/137.json";
const CARTEIRA = "https://digitalrobertlima.github.io/xBRL/wallet/";
const CHAVE = "brls-entregas.v1.";
const ABAS = [["vagas", "📦 Vagas"], ["minhas", "🛵 Minhas"], ["ganhos", "💰 Ganhos"], ["como", "❓ Como funciona"]];
const VEICULOS = [["pe", "🚶 A pé"], ["bike", "🚲 Bicicleta"], ["moto", "🏍️ Moto"]];
const S = { aba: "vagas", conta: localStorage.getItem(CHAVE + "conta") || null, veiculo: localStorage.getItem(CHAVE + "veiculo") || "bike", escrow: null, lista: [], rep: null, carregando: false, erro: null, tempo: null };
const guardar = (k, v) => { try { localStorage.setItem(CHAVE + k, v); } catch { /* ok */ } };

// Dentro da Caixa Forte o app recebe o endereço pela ponte BRLS (só leitura).
let pai = null; // origem da Caixa Forte, quando o app abre dentro dela
if (window.parent !== window) {
  const ola = setInterval(() => window.parent.postMessage({ brls: 1, tipo: "ola" }, "*"), 1000);
  setTimeout(() => clearInterval(ola), 15_000);
  window.addEventListener("message", (ev) => {
    if (ev.source !== window.parent || ev.data?.brls !== 1 || (pai && ev.origin !== pai)) return;
    if ((ev.data.tipo === "ponte" || ev.data.tipo === "conta") && valida(ev.data.endereco)) {
      pai = ev.origin; clearInterval(ola);
      S.conta = ev.data.endereco.toLowerCase(); S.daCarteira = true;
      carregarRep().then(desenhar);
    }
  });
}

// Tempo aproximado de um bloco (Polygon ~2 s), corrigido com dois blocos de verdade
async function relogio(provider, inicio) {
  try {
    const [a, b] = await Promise.all([provider.getBlock(inicio), provider.getBlock("latest")]);
    const s = (b.timestamp - a.timestamp) / Math.max(1, b.number - a.number);
    return (bloco) => b.timestamp - (b.number - bloco) * s;
  } catch { return (bloco) => Date.now() / 1000 - (S.escrow.blocoAtual - bloco) * 2; }
}

async function carregar() {
  if (S.carregando) return;
  S.carregando = true; S.erro = null; desenhar();
  try {
    if (!S.escrow) {
      const imp = await (await fetch(IMPLANTACAO)).json();
      if (!imp?.EscrowTrabalho) throw new Error("não achei o endereço do contrato de trabalhos");
      const provider = new ProvedorRotativo(RPCS, 137);
      S.escrow = new Escrow(provider, imp.EscrowTrabalho, imp.blocoInicial);
      S.relogio = await relogio(provider, Number(imp.blocoInicial));
    }
    await S.escrow.sincronizar((p) => { const el = $("#progresso"); if (el) el.textContent = `Lendo a blockchain… ${p}%`; });
    S.lista = S.escrow.entregas();
    await carregarRep();
  } catch (e) {
    console.error(e);
    S.erro = e.message || String(e);
  } finally {
    S.carregando = false;
    desenhar();
  }
}
async function carregarRep() { if (S.conta && S.escrow) S.rep = await S.escrow.reputacao(S.conta); }

const quando = (bloco) => {
  if (!S.relogio || !bloco) return "";
  const s = Date.now() / 1000 - S.relogio(bloco);
  if (s < 3600) return `há ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  return `há ${Math.round(s / 86400)} dias`;
};
const prazo = (t) => { const h = (t.prazo - Date.now() / 1000) / 3600; return h < 1 ? "menos de 1 h" : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} dias`; };
const abrirNaCarteira = (id, rotulo) => `<a class="btn" href="${CARTEIRA}?trabalho=${encodeURIComponent(id)}" target="_blank" rel="noopener">${rotulo}</a>`;

function cartaoVaga(t) {
  return `<article class="vaga">
    <header><h3>${esc(titulo(t.descricao))}</h3><b class="preco">${brls(t.valor)}</b></header>
    ${detalhes(t.descricao) ? `<p class="mudo">${esc(detalhes(t.descricao))}</p>` : ""}
    <p class="info">⏱️ prazo ${prazo(t)} · publicada ${quando(t.bloco)}${t.caucao > 0n ? ` · 🔒 caução de ${brls(t.caucao)}` : " · sem caução"}</p>
    ${abrirNaCarteira(t.id, "Ver e pegar na carteira")}
  </article>`;
}

const FASES = ["Aceita: vá até a loja", "Aceita: vá até a loja", "Marcada como entregue", "Em disputa", "Paga ✅", "Cancelada"];
function cartaoMinha(t) {
  return `<article class="vaga ${t.fim ? "fim" : ""}">
    <header><h3>${esc(titulo(t.descricao))}</h3><b class="preco">${brls(t.recebido || t.valor)}</b></header>
    <p class="info">${esc(FASES[t.estado] || "")} · ${quando(t.blocoFim || t.blocoAceite || t.bloco)}${t.nota ? ` · ${"★".repeat(t.nota)}` : ""}</p>
    ${t.fim ? "" : `<p class="mudo">Na porta, peça o código de quem recebe (palavras ou QR). Sem código, não entregue: é ele que libera o seu pagamento.</p>${abrirNaCarteira(t.id, "Abrir na carteira")}`}
  </article>`;
}

function telaVagas() {
  const vagas = S.lista.filter((t) => t.aberta && t.cliente !== S.conta);
  return `
    <section class="cartao destaque">
      <h2>Entregue com o BRLS e receba na hora</h2>
      <p>Quem pede trava o pagamento antes. Você entrega, pega o código na porta e o dinheiro cai na sua carteira. Ninguém fica te devendo.</p>
      <div class="veiculos" role="group" aria-label="Como você entrega">${VEICULOS.map(([v, n]) => v === "moto"
        ? `<button disabled title="Em breve">${n} <small>em breve</small></button>`
        : `<button data-veiculo="${v}" aria-pressed="${S.veiculo === v}">${n}</button>`).join("")}</div>
    </section>
    <h2 class="titulo-solto">Vagas abertas agora ${vagas.length ? `<small class="mudo">(${vagas.length})</small>` : ""}</h2>
    ${vagas.map(cartaoVaga).join("") || `<section class="cartao vazio"><p><b>Nenhuma vaga aberta agora.</b></p><p class="mudo">As vagas aparecem quando alguém compra na Vitrine com "entregador da rede" ou pede uma entrega. A lista atualiza sozinha a cada minuto.</p></section>`}
    ${emBreve()}`;
}

function telaMinhas() {
  if (!S.conta) return pedirConta("Para ver as suas entregas, diga qual é a sua carteira.");
  const minhas = S.lista.filter((t) => t.trabalhador === S.conta || t.candidato === S.conta);
  const andando = minhas.filter((t) => !t.fim), feitas = minhas.filter((t) => t.fim);
  return `
    <h2 class="titulo-solto">Em andamento</h2>
    ${andando.map(cartaoMinha).join("") || `<p class="mudo">Nenhuma entrega em andamento. Que tal pegar uma vaga?</p>`}
    ${feitas.length ? `<h2 class="titulo-solto">Feitas</h2>${feitas.slice(0, 30).map(cartaoMinha).join("")}` : ""}`;
}

function telaGanhos() {
  if (!S.conta) return pedirConta("Para ver quanto você ganhou, diga qual é a sua carteira.");
  const pagas = S.lista.filter((t) => t.trabalhador === S.conta && t.recebido > 0n);
  const agora = Date.now() / 1000;
  const soma = (l) => l.reduce((s, t) => s + t.recebido, 0n);
  const desde = (dias) => pagas.filter((t) => S.relogio && agora - S.relogio(t.blocoPago || t.bloco) <= dias * 86400);
  const total = soma(pagas);
  const r = S.rep;
  return `
    <section class="cedula">
      <p class="cedula-topo"><span>Você já recebeu entregando</span><span>${esc(curto(S.conta))}</span></p>
      <p class="saldo">${brls(total)}</p>
      <p class="mudo">${pagas.length} entrega(s) paga(s)${pagas.length ? ` · média de ${brls(total / BigInt(pagas.length))} por entrega` : ""}</p>
    </section>
    <section class="cartao numeros">
      <div><span class="mudo">Hoje</span><b>${brls(soma(desde(1)))}</b></div>
      <div><span class="mudo">7 dias</span><b>${brls(soma(desde(7)))}</b></div>
      <div><span class="mudo">30 dias</span><b>${brls(soma(desde(30)))}</b></div>
    </section>
    <section class="cartao">
      <h2>Sua reputação</h2>
      ${r ? `<p><b>${r.avaliacoes ? `${r.media.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ★` : "Sem avaliações ainda"}</b> <span class="mudo">${r.avaliacoes} avaliação(ões) · ${r.concluidos} trabalho(s) concluído(s) na rede</span></p>
      <p class="mudo">A nota vem de quem recebeu a entrega e fica pública na blockchain. Boas notas fazem os clientes escolherem você.</p>` : `<p class="mudo">Não deu para ler a reputação agora.</p>`}
    </section>
    <p class="mudo pe">O valor já vem sem a taxa da rede BRLS (0,1% do pagamento). Para ver tudo o que entrou e saiu da carteira, use o app Investir → Meu balanço.</p>`;
}

function telaComo() {
  return `
    <section class="cartao">
      <h2>Como funciona uma entrega</h2>
      <ol class="passos">
        <li><b>Pegue a vaga.</b> A carteira mostra o valor, o prazo e, se tiver, a caução. O endereço de retirada e o de entrega chegam cifrados só para você.</li>
        <li><b>Retire na loja.</b> Em pedido de comida, você recebe um código para mostrar no balcão: é a prova de que você é o entregador.</li>
        <li><b>Entregue e peça o código.</b> Quem recebe te passa umas palavras ou um QR. Você digita ou lê na carteira e desliza para confirmar.</li>
        <li><b>Receba na hora.</b> O código libera o pagamento direto para a sua carteira. Sem código, sem entrega: nunca entregue antes de receber o código.</li>
      </ol>
    </section>
    <section class="cartao">
      <h2>Caução: por que alguns pedidos pedem</h2>
      <p>Em entregas de valor, quem pede pode exigir uma caução (no mínimo R$ 200 em BRLS). Ela fica travada no contrato e volta inteira para você quando entrega com o código ou devolve a mercadoria com o código de devolução. Só se perde se o prazo vencer sem nenhum dos dois.</p>
    </section>
    <section class="cartao">
      <h2>Sem POL para a taxa?</h2>
      <p>Pode aceitar mesmo assim: a carteira gera um pedido que outra pessoa envia por você, e muitos pedidos já vêm com um pouco de POL para as suas próximas taxas.</p>
    </section>
    <section class="cartao">
      <h2>Segurança</h2>
      <p>Ninguém pede as suas 12 palavras: nem a loja, nem o cliente, nem este app. Endereço e telefone só chegam cifrados para quem está na entrega. Em caso de perigo, ligue 190.</p>
    </section>
    ${emBreve()}`;
}

function emBreve() {
  return `<section class="cartao em-breve">
    <h2>Em breve</h2>
    <ul>
      <li><b>🏍️ Entrega de moto.</b> Motoboy tem lei própria (habilitação na categoria A, moto registrada para frete). Vamos liberar quando o entregador puder comprovar isso pelo app.</li>
      <li><b>🗺️ Mapa das vagas.</b> Hoje cada vaga mostra só o bairro; o ponto exato vai cifrado para quem pega.</li>
      <li><b>🔔 Aviso de vaga nova perto de você.</b></li>
      <li><b>📦 Várias entregas numa rota só.</b></li>
      <li><b>🧾 Comprovante de ganhos do mês</b> para quem precisa declarar renda.</li>
    </ul>
    <p class="mudo">Sabe programar e quer ajudar? O código é aberto: <a href="https://github.com/digitalrobertlima/brls-entregas" target="_blank" rel="noopener">github.com/digitalrobertlima/brls-entregas</a>.</p>
  </section>`;
}

function pedirConta(txt) {
  return `<section class="cartao">
    <p>${esc(txt)}</p>
    <form id="form-conta" class="linha-form"><input id="campo-conta" autocomplete="off" spellcheck="false" placeholder="0x…" aria-label="Endereço da carteira"><button class="btn">Pronto</button></form>
    <p class="mudo">Só leitura: o app não precisa das suas palavras. Dentro da Caixa Forte isso é automático.</p>
  </section>`;
}

function desenhar() {
  $("#abas").innerHTML = ABAS.map(([a, n]) => `<button data-aba="${a}" aria-current="${S.aba === a ? "page" : "false"}">${n}</button>`).join("");
  $("#conta").hidden = !S.conta;
  if (S.conta) $("#conta").textContent = curto(S.conta);
  if (S.carregando && !S.lista.length) { $("#corpo").innerHTML = `<section class="cartao carregando"><div class="giro" aria-hidden="true"></div><p id="progresso">Lendo a blockchain…</p><p class="mudo">Na primeira vez demora um pouco. Depois fica guardado neste aparelho.</p></section>`; return; }
  if (S.erro && !S.lista.length) { $("#corpo").innerHTML = `<section class="cartao aviso"><p><b>Não deu para ler as entregas agora.</b></p><p class="mudo">${esc(S.erro)}</p><button class="btn" data-acao="recarregar">Tentar de novo</button></section>`; return; }
  const corpo = { vagas: telaVagas, minhas: telaMinhas, ganhos: telaGanhos, como: telaComo }[S.aba]();
  $("#corpo").innerHTML = corpo + `<p class="mudo pe">${S.carregando ? "Atualizando…" : `Atualizado direto da rede Polygon${S.erro ? ` (última tentativa falhou: ${esc(S.erro)})` : ""}.`} ${S.conta && !S.daCarteira ? `<button class="link" data-acao="trocar">Trocar carteira</button>` : ""}</p>`;
}

document.addEventListener("click", (ev) => {
  // Dentro da Caixa Forte, "abrir na carteira" troca para o app BRLS já na entrega certa (sem sair do app)
  const link = ev.target.closest("a[href*='?trabalho=']");
  if (link && pai) {
    ev.preventDefault();
    const id = new URL(link.href).searchParams.get("trabalho");
    window.parent.postMessage({ brls: 1, tipo: "abrir-app", app: "brls", trabalho: id }, pai);
    return;
  }
  const a = ev.target.closest("[data-aba]");
  if (a) { S.aba = a.dataset.aba; desenhar(); window.scrollTo(0, 0); return; }
  const v = ev.target.closest("[data-veiculo]");
  if (v) { S.veiculo = v.dataset.veiculo; guardar("veiculo", S.veiculo); desenhar(); return; }
  const acao = ev.target.closest("[data-acao]")?.dataset.acao;
  if (acao === "recarregar") carregar();
  if (acao === "trocar") { S.conta = null; S.rep = null; localStorage.removeItem(CHAVE + "conta"); desenhar(); }
});
document.addEventListener("submit", async (ev) => {
  if (ev.target.id !== "form-conta") return;
  ev.preventDefault();
  const v = $("#campo-conta").value.trim();
  if (!valida(v)) { $("#campo-conta").setCustomValidity("Endereço inválido: são 0x e mais 40 letras/números."); $("#campo-conta").reportValidity(); return; }
  S.conta = v.toLowerCase(); guardar("conta", S.conta);
  await carregarRep(); desenhar();
});
document.addEventListener("input", (ev) => { if (ev.target.id === "campo-conta") ev.target.setCustomValidity(""); });

const daUrl = new URLSearchParams(location.search).get("conta");
if (valida(daUrl)) { S.conta = daUrl.toLowerCase(); guardar("conta", S.conta); }
desenhar();
carregar();
// Vagas novas: confere a cada 60 s com a tela aberta (rede educada: nunca menos de 20 s)
setInterval(() => { if (!document.hidden && !S.carregando) carregar(); }, 60_000);
globalThis.__entregas = { S, desenhar };
