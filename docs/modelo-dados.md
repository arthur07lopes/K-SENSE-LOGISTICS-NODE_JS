# Modelo de dados

- `User`: conta do operador, e-mail unico, hash de senha e papel.
- `Product`: SKU unico, descricao, especificacoes tecnicas, saldo, estoque minimo, preco em centavos e estado ativo.
- `Company`: nome, slug, site oficial e descricao de destino demonstrativo.
- `StockMovement`: produto, operador, tipo, quantidade, saldo depois da operacao e motivo.
- `Shipment`: referencia, destino em snapshot, operador, estado e total em centavos.
- `ShipmentItem`: produto relacionado e snapshot do SKU, nome, especificacoes, quantidade e preco.
- `Payment`: identificador da Checkout Session, estado, valor e moeda.
- `WebhookEvent`: ID unico do evento Stripe para idempotencia.

Os valores monetarios sao inteiros em centavos. O saldo e alterado junto do registro do movimento em uma transacao. Aexpansao comercial deve avaliar migrations versionadas, locks adequados, politicas de reserva e conciliacao.

## Regras importantes da versao demonstrativa

- Cada expedicao pertence ao operador que a criou (`Shipment.UserId`). A consulta da ficha e a criacao do checkout verificam o mesmo identificador de usuario da sessao.
- A confirmacao usa os valores e especificacoes guardados na pre-visualizacao para criar um snapshot historico; o estoque atual e revalidado antes de gravar.
- O saldo nunca pode ficar negativo. Entradas, saidas e confirmacao de expedicao usam transacoes do Sequelize.
