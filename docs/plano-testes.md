# Plano de testes

## Testes automatizados locais

- `npm test`: conversao de reais para centavos, rejeicao de valores negativos e texto invalido.
- `node --check`: verificacao de sintaxe de todos os arquivos JavaScript (executar em cada arquivo da pasta src e public/js).

## Testes manuais obrigatorios

1. Registrar uma conta e entrar; abrir `/dashboard` antes de autenticar deve redirecionar ao login.
2. Criar produto e conferir SKU duplicado.
3. Registrar entrada e saida; tentar retirar acima do saldo deve falhar sem alterar o estoque.
4. Montar uma expedicao com quantidade zero e confirmar que o servidor solicita item positivo.
5. Confirmar expedicao; o saldo diminui uma vez e os snapshots continuam iguais depois de editar o produto.
6. Com Stripe configurado, iniciar o checkout opcional e confirmar o estado do pagamento somente depois do webhook valido; a expedição e a baixa de estoque já foram confirmadas antes.
7. Reenviar o mesmo evento e confirmar que ele nao e processado duas vezes.
8. Testar teclado, NVDA, 320 CSS px, 400% de zoom, tablet e monitor grande.
