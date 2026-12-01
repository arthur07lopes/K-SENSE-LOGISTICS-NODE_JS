# Mapa da API K-SENSE LOGISTICS

Todos os endpoints `/api/v1` exigem uma sessao autenticada. Requisicoes que alteram dados tambem precisam do token CSRF enviado no cabecalho `X-CSRF-Token`.

| Metodo | Caminho | Finalidade |
| --- | --- | --- |
| GET | `/api/v1/status` | Estado geral da aplicacao. |
| GET | `/api/v1/products` | Lista de produtos ativos. |
| GET | `/api/v1/companies` | Lista de destinos demonstrativos. |
| POST | `/api/v1/stock-movements` | Registra entrada ou saida com validacao e transacao. |
| POST | `/webhooks/stripe` | Webhook Stripe: corpo raw e assinatura validada. |

As telas EJS usam rotas HTML (por exemplo, POST `/inventory/movements` e POST `/shipments/confirm`). Os caminhos de tela e os endpoints JSON tem responsabilidades distintas.
