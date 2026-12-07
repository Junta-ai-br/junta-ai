# Planejador e metas financeiras

## 1. Objetivo e benefício

Permitir que o usuário explore um objetivo financeiro, estime um ritmo de contribuição e acompanhe suas metas.

## 2. Descrição funcional

O planejador permite informar nome, valor e prazo do objetivo e explorar cenários com ou sem histórico financeiro. Uma simulação salva pode ser posteriormente adicionada às metas do usuário.

## 3. Principais capacidades existentes

- Simular objetivos com base no mês atual, nos últimos 30 dias, na média dos últimos três meses ou sem histórico.
- Explorar o valor mensal e o prazo estimado para alcançar o objetivo.
- Salvar simulações, consultar seus detalhes no histórico e excluí-las.
- Criar uma meta a partir de uma simulação salva, mediante ação do usuário.
- Criar metas, consultar valores e progresso e acompanhar sua situação e prazo, quando informado.

## 4. Regras e comportamentos relevantes

Simulação, meta e aporte são conceitos distintos. Salvar uma simulação não cria automaticamente uma meta nem movimenta dinheiro. A criação de uma meta a partir da simulação exige uma ação própria; os prazos apresentados são estimativas, não garantias de resultado.

## 5. Limitações e estados ainda não validados

Cenários baseados em histórico dependem das movimentações disponíveis. As estimativas não garantem capacidade futura de poupança. A integração completa e o funcionamento em produção não foram validados neste levantamento; não foram executados testes nesta revisão documental.

## 6. Estado atual

**Implementado** para simulação, histórico, criação de meta a partir de simulação e acompanhamento observados no código.

[Voltar ao índice de funcionalidades](README.md).

## 7. Preparação de compatibilidade do horizonte do Planner

Esta entrega prepara o frontend para a evolução coordenada do Planner. Novas simulações salvas exigem prazo desejado e prazo estimado de até 600 meses (50 anos), com cálculo exato em centavos. A referência suficiente é arredondada para cima: para R$ 2.800,00 em 12 meses, R$ 233,34 por mês.

Um cenário acima de 600 meses continua disponível para exploração, com seu prazo matemático completo, a orientação acolhedora “Cada passo conta!” e uma explicação visível de que não pode ser salvo como novo planejamento. A contribuição escolhida não é substituída para caber no horizonte.

O histórico preserva os valores anteriores, incluindo contribuições a partir de R$ 0,01, prazo desejado até 1.200 meses e estimado até 12.000 meses. Consultar e excluir esses registros continua possível. Uma nova importação exige contribuição a partir de R$ 1,00, ambos os prazos até 600 meses e consistência matemática; registros incompatíveis orientam a criar uma nova simulação. Nenhum valor legado é recalculado ou corrigido durante a leitura.

O contrato de comunicação com o backend permanece o existente. Retomadas de importação com resultado incerto preservam a chave e o conteúdo da tentativa original. A criação de simulação ou meta não registra um aporte nem aumenta o progresso financeiro.

**Limite desta etapa:** o piso proporcional e a interação atual do slider permanecem; o novo campo monetário, o zero exploratório, a formatação compartilhada de prazos e o planejamento próprio na meta pertencem às entregas seguintes. O frontend ainda aceita o mínimo atual de R$ 0,01 para salvar cenários válidos nesta fase de compatibilidade. A aplicação autoritativa das novas regras no servidor será entregue na etapa de backend; esta preparação não representa proteção contra clientes manipulados.
