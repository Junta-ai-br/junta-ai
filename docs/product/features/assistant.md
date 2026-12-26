# Assistente conversacional

## 1. Objetivo e benefício

Permitir que o usuário converse sobre sua organização financeira e acompanhe informações em uma experiência centralizada.

## 2. Descrição funcional

O usuário escreve mensagens, recebe respostas e consulta conversas anteriores. A página também apresenta um resumo financeiro e o acompanhamento de metas.

## 3. Principais capacidades existentes

- Enviar mensagens e visualizar respostas.
- Iniciar e selecionar conversas.
- Consultar e atualizar o histórico.
- Usar opções rápidas quando apresentadas na resposta.
- Visualizar estados de processamento, falha e necessidade de conferência.

## 4. Regras e comportamentos relevantes

A interpretação de uma mensagem não comprova que uma operação financeira foi registrada. O assistente pode solicitar esclarecimentos ou confirmação; uma conclusão só deve ser apresentada após a confirmação do registro.

As demonstrações animadas da landing page são ilustrações da experiência e não comprovam execução real do assistente.

## 5. Limitações e estados ainda não validados

O processamento conversacional depende das integrações disponíveis. A presença da interface e da comunicação com os serviços não comprova execução com IA ou funcionamento completo em produção. Não foram executados testes nesta revisão documental.

## 6. Estado atual

**Implementado** na interface e na comunicação com os serviços da aplicação; funcionamento completo no ambiente implantado não validado neste levantamento.

## 7. Score de Equilíbrio Financeiro Mensal

O card usa o resultado oficial do `GET /dashboard` para o período selecionado. A ausência de `monthlyBalanceScore` preserva o indicador legado com seu nome original. Um valor nulo indica período inaplicável. Com o campo presente, o card nunca substitui o resultado por `healthScore`.

Na metodologia `monthly-balance-v1`, a barra horizontal linear representa a nota inteira de 0 a 100. A avaliação é preliminar e se refere às movimentações registradas no mês de Brasília. Comprometimento, margem, saldo e estado vêm do Backend. O comprometimento pode superar 100%. Sem registros, receitas ou despesas suficientes, o card orienta o próximo registro e omite a barra. Falhas de comunicação e inconsistências têm mensagens próprias.

A leitura exige sessão vigente, painel completo e totais coincidentes. O calendário do restante do painel é preservado. Quando o mês selecionado diverge do mês de São Paulo, a nota mensal fica oculta. O decodificador converte apenas os campos monetários numéricos previstos na raiz e preserva as strings decimais do objeto mensal.

[Voltar ao índice de funcionalidades](README.md).
