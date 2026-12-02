// Leitura do contrato de trabalhos (EscrowTrabalho) só para o que o app Entregas mostra.
// Lê os eventos direto da rede, em blocos que se ajustam (RPCs públicos limitam o intervalo),
// e guarda no aparelho: da próxima vez só busca o que é novo.
import { ABI_ESCROW } from "./abi-escrow.js";

const E = globalThis.ethers;
export const ENTREGA = 1; // modalidade "Entrega" no contrato

export class Escrow {
  constructor(provider, endereco, blocoInicial) {
    this.provider = provider;
    this.endereco = endereco;
    this.contrato = new E.Contract(endereco, ABI_ESCROW, provider);
    this.iface = this.contrato.interface;
    this.chave = `brls-entregas.v1.${endereco.toLowerCase()}`;
    this.inicio = Number(blocoInicial) || 0;
    try { this.cache = JSON.parse(localStorage.getItem(this.chave) || "null"); } catch { this.cache = null; }
    if (!this.cache || this.cache.v !== 1) this.cache = { v: 1, ultimo: this.inicio - 1, eventos: [] };
    this.passo = 20_000;
  }

  async sincronizar(aviso) {
    const atual = await this.provider.getBlockNumber();
    let de = Math.max(this.cache.ultimo + 1, this.inicio);
    while (de <= atual) {
      const ate = Math.min(atual, de + this.passo - 1);
      let logs;
      try { logs = await this.provider.getLogs({ address: this.endereco, fromBlock: de, toBlock: ate }); }
      catch (e) { if (this.passo > 200) { this.passo = Math.floor(this.passo / 2); continue; } throw e; }
      for (const l of logs) {
        let ev;
        try { ev = this.iface.parseLog(l); } catch { continue; }
        if (!ev) continue;
        this.cache.eventos.push({ nome: ev.name, bloco: l.blockNumber, tx: l.transactionHash, args: Object.fromEntries(ev.fragment.inputs.map((inp, i) => [inp.name, typeof ev.args[i] === "bigint" ? ev.args[i].toString() : ev.args[i]])) });
      }
      this.cache.ultimo = ate;
      de = ate + 1;
      if (this.passo < 50_000 && logs.length < 500) this.passo = Math.floor(this.passo * 1.5);
      aviso?.(Math.max(0, Math.round(((ate - this.inicio) / Math.max(1, atual - this.inicio)) * 100)));
    }
    try { localStorage.setItem(this.chave, JSON.stringify({ ...this.cache, eventos: this.cache.eventos.slice(-8000) })); } catch { /* aparelho cheio */ }
    this.blocoAtual = atual;
  }

  /** Um resumo por trabalho de entrega, montado só pelos eventos (sem chamada extra). */
  entregas() {
    const mapa = new Map();
    const zero = E.ZeroAddress.toLowerCase();
    for (const ev of this.cache.eventos) {
      const id = String(ev.args.id);
      if (ev.nome === "TrabalhoCriado") {
        if (Number(ev.args.modalidade) !== ENTREGA) continue;
        mapa.set(id, { id, cliente: ev.args.cliente.toLowerCase(), trabalhador: ev.args.trabalhador.toLowerCase(), valor: BigInt(ev.args.valor), prazo: Number(ev.args.prazo), descricao: String(ev.args.descricao || ""), bloco: ev.bloco, caucao: 0n, estado: 0, recebido: 0n, candidato: null });
        continue;
      }
      const t = mapa.get(id);
      if (!t) continue;
      if (ev.nome === "TrabalhoConfigurado") t.caucao = BigInt(ev.args.caucao);
      if (ev.nome === "TrabalhoAceito") { t.trabalhador = ev.args.trabalhador.toLowerCase(); t.estado = Math.max(t.estado, 1); t.blocoAceite = ev.bloco; }
      if (ev.nome === "CandidaturaRecebida") t.candidato = ev.args.candidato.toLowerCase();
      if (ev.nome === "CandidaturaEncerrada") t.candidato = null;
      if (ev.nome === "EntregaMarcada") t.estado = Math.max(t.estado, 2);
      if (ev.nome === "Pagamento" && ev.args.para.toLowerCase() === t.trabalhador) { t.recebido += BigInt(ev.args.liquido); t.blocoPago = ev.bloco; }
      if (ev.nome === "TrabalhoConcluido") { t.estado = 4; t.fim = "concluido"; t.blocoFim = ev.bloco; }
      if (ev.nome === "TrabalhoCancelado") { t.estado = 5; t.fim = "cancelado"; t.blocoFim = ev.bloco; }
      if (ev.nome === "DisputaResolvida") { t.estado = 4; t.fim = "resolvido"; t.blocoFim = ev.bloco; }
      if (ev.nome === "Avaliacao" && ev.args.avaliado.toLowerCase() === t.trabalhador) t.nota = Number(ev.args.estrelas);
    }
    for (const t of mapa.values()) t.aberta = t.trabalhador === zero && !t.candidato && !t.fim && t.prazo > Date.now() / 1000;
    return [...mapa.values()].sort((a, b) => b.bloco - a.bloco);
  }

  async reputacao(conta) {
    try {
      const r = await this.contrato.reputacao(conta);
      const av = Number(r[2]);
      return { concluidos: Number(r[0]), avaliacoes: av, media: av ? Number(r[4]) / av : 0, desde: Number(r[5]) };
    } catch { return null; }
  }
}
