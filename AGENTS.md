# Orientações para agentes no Frontend

1. Confirme o escopo, o ponto de parada e os riscos para dados, interface, contratos e publicação. Siga o [guia de desenvolvimento](docs/team/guia-de-desenvolvimento.md) e preserve as alterações e worktrees existentes.
2. No workspace autorizado, localize a fonte institucional indicada pela equipe. Na main atualizada dessa fonte, leia o AGENTS.md da raiz e siga o link de engenharia do README da raiz até o índice “Engenharia e agentes de desenvolvimento”. Use o roteiro para consultar apenas as políticas e os contratos vigentes aplicáveis ao risco. SHAs históricos servem para rastreabilidade.
3. Se faltar uma fonte normativa necessária ou houver conflito, informe o impedimento e o impacto à equipe pelo canal autorizado. Suspenda a etapa afetada até obter a fonte ou a decisão. Mantenha referências restritas, dados pessoais e credenciais fora dos arquivos, logs e discussões públicos.

## Fontes locais por tarefa

- **Interface e acessibilidade** — consulte o [Design System](docs/design-system/ds-01-overview.md), reutilize componentes e tokens e valide a experiência afetada.
- **Comportamento e integração** — parta do [índice de funcionalidades](docs/product/features/README.md) e confira o contrato da API afetada. O Backend autoriza e executa operações financeiras. Exiba sucesso somente com confirmação do Backend. Em caso de resultado incerto, reconcilie a operação antes de repetir qualquer efeito.
- **Documentação** — siga o [guia de organização documental](docs/documentation-guide.md).

Execute os gates aplicáveis e relate escopo, fontes, diff, resultados e impedimentos. Pare na etapa autorizada.

Aplique a orientação institucional “Eficiência operacional e consumo de tokens”, disponível no índice de engenharia da fonte institucional autorizada. Consulte apenas as fontes pertinentes, reutilize evidências e dimensione a investigação e a validação pelo risco, sem omitir gates críticos.
