# BRLS Entregas

App da rede **BRLS — Real Soberano** para quem entrega: **entregue e receba na hora.**

- **📦 Vagas**: entregas abertas agora, com valor, prazo e caução (se tiver).
- **🛵 Minhas**: as suas entregas em andamento e as já feitas, com a nota de quem recebeu.
- **💰 Ganhos**: quanto você recebeu hoje, em 7 e em 30 dias e no total, e a sua reputação.
- **❓ Como funciona**: retirar na loja, pedir o código na porta, a caução, entregar sem ter POL e as regras de segurança.

Quem pede trava o pagamento no contrato antes. Na porta, quem recebe passa um código (palavras ou QR), e só esse código libera o pagamento. **Sem código, sem entrega.**

**Só leitura.** Pegar a vaga, mostrar o código e receber acontecem na carteira BRLS, que abre direto na entrega certa (`…/xBRL/wallet/?trabalho=<id>`). Este app nunca pede as 12 palavras.

## Telas

Computador, tablet e celular, com uma vaga inventada.

![Tela de vagas de entrega](docs/telas/entregas.webp)

### Perguntar a uma IA

O botão **💬 Perguntar a uma IA como funciona** mostra um texto de até 1.500 letras para colar em qualquer IA e tirar dúvidas. Ele é fixo e só explica o app: não leva endereço, saldo, chave nem palavras. O texto mora em `src/resumo-ia.js`; mudou uma regra citada ali, atualize-o.

![Caixa com o texto para a IA, no computador, no tablet e no celular](docs/telas/entregas-ia.webp)

## Em breve
- 🏍️ **Entrega de moto.** Motofrete tem lei própria (Lei 12.009/2009: habilitação na categoria A e moto registrada para frete). Fica liberada quando o entregador puder comprovar isso pelo app.
- 🗺️ Mapa das vagas, 🔔 aviso de vaga nova perto de você, 📦 várias entregas numa rota só e 🧾 comprovante de ganhos do mês.

Quer ajudar a construir? Abra uma *issue* ou um *pull request*.

## Rodar e testar
```bash
python3 -m http.server 8080      # abrir http://127.0.0.1:8080/
npm install && npx playwright install chromium
npm test                         # tela no navegador com a blockchain simulada
```
Licença MIT.
