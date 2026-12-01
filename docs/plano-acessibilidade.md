# Plano de verificacao de acessibilidade

1. Navegar somente com Tab, Shift+Tab, Enter, Espaco e setas quando apropriado.
2. Confirmar que o link "Pular para o conteudo principal" aparece ao receber foco.
3. Conferir nomes, instrucoes e erros de todos os campos com NVDA.
4. Verificar ordem de titulos e landmarks.
5. Conferir a leitura das tabelas e seus cabecalhos.
6. Confirmar que a mensagem de pre-visualizacao e a resposta do servidor sao anunciadas.
7. Ativar reducao de movimento no sistema operacional e no navegador.
8. Testar largura equivalente a 320 CSS px, zoom de 400%, tablet, desktop e monitor ultrawide.
9. Registrar navegador, versao do NVDA, resolucao/viewport, resultado e correcoes.

A compatibilidade deve ser verificada em execucao. HTML semantico e atributos ARIA nao substituem testes com tecnologia assistiva.

- As tabelas que podem exceder a largura da tela ficam em regioes com `tabindex=0`, nome acessivel e rolagem horizontal por teclado.
- A cor nao e a unica maneira de identificar estoque baixo; o valor numerico e o texto do painel continuam visiveis.
