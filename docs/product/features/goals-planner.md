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

## 7. Contribuições inclusivas e horizonte do Planner

Novas simulações salvas exigem prazo desejado e prazo estimado de até 600 meses (50 anos), com cálculo exato em centavos. A referência suficiente é arredondada para cima: para R$ 2.800,00 em 12 meses, R$ 233,34 por mês.

Um cenário acima de 600 meses continua disponível para exploração, com seu prazo matemático completo, a orientação acolhedora “Cada passo conta!” e uma explicação visível de que não pode ser salvo como novo planejamento. A contribuição escolhida não é substituída para caber no horizonte.

O histórico preserva os valores anteriores, incluindo contribuições a partir de R$ 0,01, prazo desejado até 1.200 meses e estimado até 12.000 meses. Consultar e excluir esses registros continua possível. Uma nova importação exige contribuição a partir de R$ 1,00, ambos os prazos até 600 meses e consistência matemática; registros incompatíveis orientam a criar uma nova simulação. Nenhum valor legado é recalculado ou corrigido durante a leitura.

O contrato de comunicação com o backend permanece o existente. Retomadas de importação com resultado incerto preservam a chave e o conteúdo da tentativa original. A criação de simulação ou meta não registra um aporte nem aumenta o progresso financeiro.

A sugestão inicial usa a margem positiva do histórico disponível com receita ou, na ausência dela, o valor do objetivo dividido pelo prazo desejado. Arredonde a sugestão para cima em centavos, com mínimo de R$ 1,00. O slider começa em zero e acompanha o campo monetário editável. Ao editar parâmetros, preserve o valor escolhido explicitamente, inclusive zero. Uma nova simulação começa com a sugestão atual.

Aplique nesta ordem as orientações para a contribuição mensal.

1. **Zero** permite apenas exploração, sem estimativa, salvamento ou importação. “Tudo bem começar quando for possível. Neste momento, você não precisa assumir um compromisso mensal. Quando sua realidade financeira permitir, poderá retomar seu planejamento.”
2. **R$ 0,01 a R$ 0,99** é uma entrada inválida. Sinalize o mínimo sem arredondar nem salvar. A partir de R$ 1,00 são permitidos centavos.
3. **Acima de 600 meses estimados**, mantenha “Cada passo conta!” e “Com essa contribuição mensal, seu objetivo ultrapassa nosso horizonte de planejamento de 50 anos. Que tal estabelecer metas intermediárias para avançar no seu próprio ritmo?”
4. **Contribuição válida abaixo da sugestão atual**, com estimativa de até 600 meses, recebe o incentivo “Cada passo conta. Mesmo começando com pouco, você já está construindo o caminho para alcançar sua meta. Você pode ajustar esse valor conforme sua realidade mudar.”
5. **Demais casos** comparam o prazo estimado com o desejado.

Apresente durações a partir de 60 meses em anos e meses, omitindo o restante zero. No card de Metas, mostre o planejamento original somente a partir de `planning.monthlyAmount` e `planning.durationMonths` retornados pelo Backend. Não derive valores do saldo, do prazo desejado ou da simulação de origem. A exclusão da simulação não altera a meta.
