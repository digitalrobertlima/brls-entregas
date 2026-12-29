// Teste da tela no navegador (celular) com a blockchain simulada: vagas, minhas entregas, ganhos e "em breve".
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
await import(join(raiz, "src/vendor/ethers.umd.min.js"));
const E = globalThis.ethers;
const { ABI_ESCROW } = await import(join(raiz, "src/abi-escrow.js"));
const iface = new E.Interface(ABI_ESCROW);

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const servidor = createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const corpo = await readFile(join(raiz, p === "/" ? "index.html" : p));
    res.writeHead(200, { "content-type": tipos[extname(p) || ".html"] || "application/octet-stream" });
    res.end(corpo);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const porta = servidor.address().port;

let falhas = 0, total = 0;
const ok = (nome, cond, extra = "") => { total++; if (cond) console.log(`PASS  ${nome}`); else { falhas++; console.log(`FAIL  ${nome} ${extra}`); } };

const ESCROW = "0xe1045bf93c1F88c5C41C105c795c41075f68bd17";
const EU = "0x00000000000000000000000000000000000000aa", CLI = "0x00000000000000000000000000000000000000bb", Z = E.ZeroAddress;
const r = (n) => E.parseEther(String(n));
const agora = Math.floor(Date.now() / 1000);
const BLOCO = 1_000_000;
let n = 0;
const log = (nome, args, bloco) => {
  const { data, topics } = iface.encodeEventLog(iface.getEvent(nome), args);
  return { address: ESCROW, data, topics, blockNumber: "0x" + bloco.toString(16), transactionHash: "0x" + (++n).toString(16).padStart(64, "0"), logIndex: "0x0", blockHash: "0x" + "1".repeat(64), transactionIndex: "0x0", removed: false };
};
const logs = [
  // vaga aberta com caução
  log("TrabalhoCriado", [1n, CLI, Z, 1, r(12), BigInt(agora + 7200), 1, true, false, "📦 Entrega: Pastelândia → Savassi\nPastel e caldo, 2 sacolas"], BLOCO + 10),
  log("TrabalhoConfigurado", [1n, Z, false, r(200)], BLOCO + 10),
  // minha entrega em andamento
  log("TrabalhoCriado", [2n, CLI, Z, 1, r(8), BigInt(agora + 7200), 1, true, false, "📦 Entrega: Centro → Funcionários"], BLOCO + 20),
  log("TrabalhoAceito", [2n, EU], BLOCO + 25),
  // minha entrega paga
  log("TrabalhoCriado", [3n, CLI, Z, 1, r(10), BigInt(agora + 7200), 1, true, false, "📦 Entrega antiga"], BLOCO + 30),
  log("TrabalhoAceito", [3n, EU], BLOCO + 31),
  log("Pagamento", [3n, EU, r(9.99), r(0.01)], BLOCO + 40),
  log("TrabalhoConcluido", [3n, CLI, EU], BLOCO + 40),
  log("Avaliacao", [3n, CLI, EU, 5], BLOCO + 41),
  // trabalho que não é entrega (não aparece)
  log("TrabalhoCriado", [4n, CLI, Z, 0, r(50), BigInt(agora + 7200), 1, false, true, "🧹 Faxina"], BLOCO + 50),
];
const atual = BLOCO + 100;
const bloco = (num) => ({ number: "0x" + num.toString(16), timestamp: "0x" + (agora - (atual - num) * 2).toString(16), hash: "0x" + "2".repeat(64), parentHash: "0x" + "3".repeat(64), transactions: [], gasLimit: "0x1", gasUsed: "0x0", miner: Z, difficulty: "0x0", extraData: "0x", baseFeePerGas: "0x1", nonce: "0x0000000000000000" });
const repData = E.AbiCoder.defaultAbiCoder().encode(["uint32", "uint32", "uint32", "uint32", "uint64", "uint64", "uint128"], [1, 0, 1, 1, 5, agora - 86400 * 10, r(10)]);

function rpc(c) {
  if (c.method === "eth_blockNumber") return "0x" + atual.toString(16);
  if (c.method === "eth_chainId") return "0x89";
  if (c.method === "eth_getLogs") { const f = c.params[0]; const de = Number(f.fromBlock), ate = Number(f.toBlock); return logs.filter((l) => Number(l.blockNumber) >= de && Number(l.blockNumber) <= ate); }
  if (c.method === "eth_getBlockByNumber") return bloco(c.params[0] === "latest" ? atual : Number(c.params[0]));
  if (c.method === "eth_call") return repData;
  return null;
}

const navegador = await chromium.launch();
const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pagina = await ctx.newPage();
const erros = [], csp = [];
pagina.on("pageerror", (e) => erros.push(e.message));
pagina.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
await pagina.route(/^https:\/\//, async (route) => {
  const req = route.request();
  const u = new URL(req.url());
  const json = (b) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) });
  if (u.host === "digitalrobertlima.github.io") return json({ EscrowTrabalho: ESCROW, blocoInicial: BLOCO });
  if (req.method() === "POST") {
    const c = JSON.parse(req.postData());
    const lista = Array.isArray(c) ? c : [c];
    const resp = lista.map((x) => ({ jsonrpc: "2.0", id: x.id, result: rpc(x) }));
    return json(Array.isArray(c) ? resp : resp[0]);
  }
  return route.fulfill({ status: 404, body: "" });
});

await pagina.goto(`http://127.0.0.1:${porta}/`);
await pagina.waitForSelector(".vaga", { timeout: 30_000 });
const vagas = await pagina.$$eval(".vaga h3", (l) => l.map((x) => x.textContent));
ok("só a vaga de ENTREGA aberta aparece", vagas.length === 1 && vagas[0].includes("Pastelândia → Savassi"), vagas.join(" | "));
const corpo = await pagina.textContent("#corpo");
ok("vaga mostra valor, prazo e caução", /R\$\s*12,00/.test(corpo) && /prazo/.test(corpo) && /caução de R\$\s*200,00/.test(corpo));
ok("botão leva à carteira na entrega certa", (await pagina.getAttribute(".vaga a.btn", "href")).endsWith("/wallet/?trabalho=1"));
ok("moto aparece como em breve, sem poder escolher", await pagina.isDisabled('.veiculos button:has-text("Moto")') && /Entrega de moto/.test(corpo));
await pagina.screenshot({ path: join(raiz, "tests", "vagas.png"), fullPage: true });

await pagina.click('[data-aba="minhas"]');
await pagina.fill("#campo-conta", EU);
await pagina.click("#form-conta button");
await pagina.waitForSelector(".vaga");
const minhas = await pagina.textContent("#corpo");
ok("minhas: em andamento e feita", /Centro → Funcionários/.test(minhas) && /Entrega antiga/.test(minhas) && /Paga ✅/.test(minhas) && /★★★★★/.test(minhas));

await pagina.click('[data-aba="ganhos"]');
const ganhos = await pagina.textContent("#corpo");
ok("ganhos: R$ 9,99 recebidos em 1 entrega", /R\$\s*9,99/.test(await pagina.textContent(".saldo")) && /1 entrega\(s\) paga\(s\)/.test(ganhos));
ok("reputação lida do contrato (5 ★, 1 avaliação)", /5 ★/.test(ganhos) && /1 avaliação/.test(ganhos));
await pagina.screenshot({ path: join(raiz, "tests", "ganhos.png"), fullPage: true });

await pagina.click('[data-aba="como"]');
const como = await pagina.textContent("#corpo");
ok("como funciona: código na porta e caução explicados", /Sem código, sem entrega/.test(como) && /Caução/.test(como) && /190/.test(como));
ok("nunca pede as 12 palavras", !/digite suas (12 )?palavras/i.test(como));
// Perguntar a uma IA: texto curto, fixo, mostrado antes; copia ou deixa marcado
const { RESUMO_IA, TETO_IA } = await import(join(raiz, "src/resumo-ia.js"));
ok(`texto para a IA cabe em ${TETO_IA} letras`, RESUMO_IA.length <= TETO_IA, `${RESUMO_IA.length}`);
ok("texto para a IA não leva endereço nem promete rendimento", !/0x[0-9a-f]{4}/i.test(RESUMO_IA) && !/rende|a\.a\.|APY|ao ano/i.test(RESUMO_IA.replace("Não promete rendimento", "")));
ok("texto manda a IA não pedir as palavras", /não me peça minhas palavras/.test(RESUMO_IA));
await pagina.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { globalThis.__copiado = t; } } }));
await pagina.click("#ia");
ok("a pessoa vê o texto antes de copiar", (await pagina.inputValue("#ia-texto")) === RESUMO_IA);
await pagina.click("#ia-copiar");
ok("copia o mesmo texto e avisa", (await pagina.evaluate(() => globalThis.__copiado)) === RESUMO_IA && /Copiado/.test(await pagina.textContent("#ia-aviso")));
await pagina.click("#ia-fechar");
await pagina.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("negado"); } } }));
await pagina.click("#ia");
await pagina.click("#ia-copiar");
ok("sem permissão de copiar, o texto fica marcado", await pagina.evaluate(() => { const t = document.querySelector("#ia-texto"); return t.selectionEnd - t.selectionStart === t.value.length; }));
for (const w of [320, 820, 1440]) {
  await pagina.setViewportSize({ width: w, height: 800 });
  ok(`caixa da IA cabe em ${w}px`, await pagina.evaluate(() => { const r = document.querySelector("#ia-caixa").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }));
}
await pagina.click("#ia-fechar");
ok("sem erros de JavaScript", erros.length === 0, erros.join(" | "));
ok("sem violação de CSP", csp.length === 0, csp.join(" | "));

await navegador.close();
servidor.close();
console.log(`\n${total - falhas}/${total} verificações passaram.`);
if (falhas) process.exit(1);
