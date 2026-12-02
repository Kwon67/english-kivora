# Kivora English · mapa de navegação da landing

A origem é `/`. Os nomes abaixo incluem os rótulos acessíveis dos ícones. A coluna de destino mostra a URL após a interação. Os controles da segunda tabela operam no endereço que já está aberto, inclusive quando ele contém um fragmento.

## Links e navegação

| Área | Controle | Destino |
| --- | --- | --- |
| Atalho de teclado | Ir para o conteúdo principal | `/#main-content` |
| Cabeçalho | Símbolo K | `/` |
| Cabeçalho, menu mobile e abertura | Como funciona | `/#como-funciona` |
| Cabeçalho e menu mobile | Seu nível | `/#seu-caminho` |
| Cabeçalho e menu mobile | Plano gratuito | `/#precos` |
| Cabeçalho e menu mobile | Dúvidas | `/#faq` |
| Cabeçalho desktop | Entrar | `/login` |
| Menu mobile | Já tenho uma conta | `/login` |
| Cabeçalho, menu mobile, abertura e plano gratuito | Começar grátis | `/register` |
| Índice após a abertura | Praticar | `/#practice-choose`, seleciona Escolher |
| Índice após a abertura | Revisar | `/#practice-recall`, seleciona Relembrar |
| Índice após a abertura | Conversação | `/#conversacao` |
| Revisão espaçada | Revisar palavras | `/#practice-recall` |
| Conversação com IA | Criar conta para conversar | `/register` |
| Seu nível | Criar conta, disponível nos seis níveis | `/register` |
| Blitz | Abrir o Blitz | `/blitz` para membros com acesso. Visitantes seguem para `/login?next=%2Fblitz`. A autenticação também pode exigir verificação ou onboarding. |
| Blitz | Criar conta para jogar | `/register` |
| Rodapé | Globo · Explore os níveis de inglês | `/#seu-caminho` |
| Rodapé | Balão · Perguntas frequentes | `/#faq` |
| Rodapé | Símbolo K, assinatura Kivora e seta Voltar ao início | `/#main-content` |
| Rodapé | Comece seu cadastro gratuito · campo Seu e-mail e botão Continuar para o cadastro | `/register` após validação. O cadastro recupera o endereço nesta aba, sem incluí-lo na URL. |
| Rodapé | Fale com a Kivora | `/contato`, página pública Fale conosco. Antes, este link abria o aplicativo de e-mail. |
| Rodapé | Balão Enviar e-mail | `mailto:kivora.dev@outlook.com`, abre o aplicativo de e-mail |
| Rodapé | Privacidade | `/privacy` |
| Rodapé | Termos de uso | `/terms` |
| Rodapé | Criar conta grátis | `/register` |

## Controles que agem na própria landing

| Área | Área clicável ou botão | Resultado |
| --- | --- | --- |
| Menu mobile | Menu (Abrir menu), Fechar menu e fundo do diálogo | Abre ou fecha o menu. Escape também fecha e devolve o foco. |
| Prática | Escolher, Montar e Relembrar | Troca o exercício no mesmo painel. Clicar nas abas preserva a URL. |
| Escolher | Alternativas a, an, the ou two, conforme a questão | Seleciona a resposta e habilita Confirmar. |
| Escolher | Confirmar, Tentar de novo, Continuar e Praticar novamente | Corrige a resposta, permite repetir a questão, avança ou reinicia a sequência. |
| Montar | Blocos “Can I have”, “a coffee,” e “please?” no banco e na frase | Adiciona ou remove o trecho escolhido. |
| Montar | Verificar frase e botão Recomeçar frase | Confere a ordem dos blocos ou limpa a frase. |
| Relembrar | Revelar significado | Mostra a tradução e os controles de revisão. |
| Relembrar | De novo, Difícil, Lembrei e Fácil | Mostra o intervalo de revisão correspondente. |
| Relembrar | Próxima expressão | Avança para o cartão seguinte. |
| Flashcard de viagem | Face do cartão · Revelar tradução / Voltar ao inglês | Alterna entre inglês e português. |
| Flashcard de viagem | Ouvir frase / Tentar ouvir de novo | Reproduz o áudio “Is this seat taken?”. |
| Seu nível | A1, A2, B1, B2, C1 e C2 | Atualiza o exemplo e o objetivo do nível. A faixa também responde a teclado e deslize. |
| Prévia Blitz | Três traduções por rodada | Seleciona uma resposta e atualiza o placar da demonstração. |
| Prévia Blitz | Próxima rodada, Ver resultado e Jogar de novo | Avança, exibe o total de acertos ou reinicia. |
| Dúvidas frequentes | “Preciso saber inglês para começar?”, “O que torna as revisões inteligentes?”, “Como funciona o AI Tutor?”, “Posso assinar o Pro agora?” e “Funciona no celular?” | Cada pergunta abre ou fecha a própria resposta. |
| Rodapé | Endereço de e-mail · Copiar e-mail | Copia o endereço, com feedback no rodapé. |
| Rodapé | Puxar o alfinete e rasgar o papel novamente | Repete o efeito do papel. |
| Avisos condicionais do aplicativo | Atualizar e Dispensar | Quando há uma atualização disponível, Atualizar aplica a versão e recarrega o endereço atual. Após a conexão voltar, Dispensar fecha o aviso. |

## Segunda auditoria visual · 2 de dezembro de 2026

A referência foi a landing e o aviso “Atualização pronta” da prévia local. O botão principal usa verde-oliva (`#40552F`) com texto branco, os títulos usam Newsreader e os controles usam DM Sans. O ícone do aviso e as ilustrações ficam sobre fundo transparente. Cores de erro, acerto e classificação têm função própria e devem continuar distinguíveis.

### Onde aplicar a identidade

| Prioridade | Onde a diferença aparece | Evidência e ajuste indicado |
| --- | --- | --- |
| Alta | Conta · erro em `/login`, aviso em `/login?confirmation=check`, confirmação após cadastro em `/register` | No navegador, o erro de login usa o coral antigo `#FFB4A7` e o aviso de confirmação usa a cor de destaque antiga a 25%. No código do cadastro, a mensagem de sucesso e o link “Ir para o login” também usam `bg-brand-accent`. Compartilhar os estilos de feedback entre os formulários. Usar o tom de erro da landing para falhas, sálvia para confirmação e oliva para a ação principal. |
| Alta | Blitz · botão “Entrar na arena” em `/blitz` e “Jogar Blitz” em `/blitz/ranking` | Na prévia com membro fictício, o primeiro botão apareceu em `#8ED462` com raio de 16 px, embora o título do lobby já use Newsreader. O ranking também usa o botão verde-claro e o título em Inter. Corrigir a regra compartilhada que sobrepõe o botão do lobby e reutilizar o mesmo estilo no ranking. |
| Média | Partida `/blitz/play`, saída, resultado e carregamento do Blitz | O título da partida usa Inter. Pelo código, os estados de resultado, confirmação de saída e carregamento também dependem da paleta anterior. Aplicar a identidade à estrutura, aos títulos e às ações, mantendo os sinais de acerto, erro, vidas e recorde. |
| Média | Primeiro acesso · `/onboarding` | A primeira tela depois da confirmação de cadastro exibe “Bem-vindo ao Kivora English” em Inter e o botão “Começar” em `#8ED462`. Atualizar o cabeçalho, o progresso e os controles compartilhados pelos passos. |
| Média | Continuidade do acesso · link expirado em `/auth/new-password`, retorno e erros de recuperação, reenvio e MFA | O formulário de recuperação e o de reenvio já têm tipografia e botão alinhados. No link expirado, “Solicitar outro link” aparece como texto na cor do corpo, sem sublinhado. Os componentes de recuperação e MFA ainda declaram estilos antigos para alguns avisos. Padronizar as mensagens e destacar a ação que permite continuar. |
| Média | Página `/offline`, página 404 e telas de falha | Offline e 404 exibiram títulos em Inter e a navegação pública anterior. O 404 mantém o ícone dentro de um círculo colorido. Pelo código, as telas de erro de rota e erro global também usam o tratamento antigo. Aplicar cabeçalho, título e ação de recuperação da identidade pública, mantendo o erro global independente dos componentes que podem ter falhado. |
| Acabamento transversal | Ponteiro no desktop e notificações temporárias do Sonner | O ponteiro personalizado apareceu em `#8ED462` no login. O Sonner ainda configura borda e fundo de destaque no ícone e tipografia da interface anterior. Alinhar o ponteiro e os avisos ao estilo do componente PWA, preservando a distinção entre sucesso, erro e alerta. |

### Áreas já alinhadas

A landing, o menu mobile, as estruturas de login e cadastro, contato, privacidade e termos usam a referência visual. O lobby do Blitz já tem o título editorial e a ilustração da landing. O aviso PWA compartilha tipografia, botão e ícone com fundo transparente nas suas variantes. As ilustrações de conta e contato dispensam painel de fundo.

### Cobertura da verificação

Inspeção da prévia local em Chromium com larguras de 505 e 1440 px. Foram percorridos os links da landing, o menu móvel, os destinos públicos, um erro de login simulado, o aviso de confirmação, a recuperação com link inválido, o reenvio, offline e 404. O lobby, a partida, o ranking e a entrada do onboarding foram examinados em ambiente local com membro fictício. A conferência dos controles do Blitz incluiu a folha de estilos da rota. MFA autenticado, sucesso após cadastro, resultado e saída da partida, falhas globais e notificações Sonner foram revisados no código. O escopo cobre a jornada a partir da landing e os estados compartilhados que podem aparecer nela.

### Ajustes aplicados após a auditoria

Os destinos públicos, os formulários de conta e seus avisos compartilham a tipografia e as cores da landing. O mesmo padrão se estende às ações do Blitz, ao primeiro acesso, às telas offline e de erro, às notificações e ao ponteiro do desktop. Os títulos usam Newsreader, os controles usam DM Sans e as ações principais usam verde-oliva com texto branco. Ações destrutivas e mensagens de erro têm um tom próprio.

Na prévia final, a verificação em navegador cobriu os destinos públicos, a recuperação com dados inválidos, as notificações de erro e atualização, o ranking, a saída e o resultado de uma partida, além das primeiras etapas do onboarding. As rotas de membro foram exercitadas com dados fictícios. O login móvel foi testado com uma resposta de autenticação simulada. MFA autenticado, confirmação por e-mail real e erro global tiveram revisão de código.
