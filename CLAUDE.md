# CLAUDE.md — brls-entregas

App da rede BRLS (dono: Robert). As regras do ecossistema estão no `CLAUDE.md` do repositório **xBRL**; aqui valem também estas:

1. **Só leitura.** As ações (pegar a vaga, caução, códigos, avaliar) ficam na carteira BRLS, aberta por `…/xBRL/wallet/?trabalho=<id>`. Este app nunca pede as 12 palavras nem assina nada.
2. **Sem código, sem entrega**: todo texto reforça que o entregador só entrega depois de receber o código.
3. **Moto: em breve** (decisão do dono, 02/12/2026). Só liberar com nova decisão do dono e com comprovação de habilitação A e de veículo de frete (Lei 12.009/2009). O que ainda não dá para fazer aparece como "em breve", com o motivo, e convida quem programa.
4. Leitura da rede: `src/escrow.js` (eventos do EscrowTrabalho, guardados no aparelho). ABI copiada de `xBRL/wallet/src/abis.js` em `src/abi-escrow.js`: mudou o contrato, atualize. Endereços vêm do `deployments/137.json` do xBRL.
5. Todo pedido passa por `src/rede-educada.js` (cópia do xBRL). `src/rede-ponte.js` é o primeiro import (APK com Tor), garantido por `src/inicio.js`. Vagas atualizam a cada 60 s, com a tela aberta.
6. Identidade "Cédula viva" (`estilo.css`, tokens iguais aos do xBRL). Português simples; texto de fora sempre por `esc()`.
7. Antes de publicar: `npm test` verde.

**Perguntar a uma IA** (pedido do dono, 26/12/2026): o texto de `src/resumo-ia.js` é fixo, tem no máximo 1.500 letras e nunca leva endereço, saldo, chave ou palavras. Mudou uma regra ou função citada ali, atualize o texto. Mudou uma tela, atualize a imagem em `docs/telas/` (só dados inventados).
