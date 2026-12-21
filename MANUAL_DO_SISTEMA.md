# Manual Completo do Sistema — Pajo CRM / PajoZap

Este manual explica, passo a passo e em linguagem simples, **como configurar e usar o sistema do zero**, **o que precisa estar habilitado** e **para que serve cada parâmetro**.

---

## Sumário Rápido

1. [Checklist: O que precisa estar habilitado para tudo funcionar](#1-checklist-o-que-precisa-estar-habilitado-para-tudo-funcionar)
2. [Conexões (WhatsApp Web, API Oficial e Cancelar Conexão Pendente)](#2-conexões-whatsapp-web-api-oficial-e-cancelar-conexão-pendente)
3. [Integrações de IA (OpenAI, Claude, Gemini e Grok)](#3-integrações-de-ia-openai-claude-gemini-e-grok)
4. [Google Calendar (Sincronização, Cores por Agenda, Editar e Excluir)](#4-google-calendar-sincronização-cores-por-agenda-editar-e-excluir)
5. [Agentes IA — Passo a passo e explicação de todos os parâmetros](#5-agentes-ia--passo-a-passo-e-explicação-de-todos-os-parâmetros)
6. [Como fazer a IA consultar o Google Calendar e agendar automaticamente](#6-como-fazer-a-ia-consultar-o-google-calendar-e-agendar-automaticamente)
7. [Diferença entre Agendar Reunião/Demonstração vs Reserva de Produto](#7-diferença-entre-agendar-reuniãodemonstração-vs-reserva-de-produto)
8. [Atendimentos (Tickets): Novo Atendimento, Transferência e Excluir Resolvidos do Banco](#8-atendimentos-tickets-novo-atendimento-transferência-e-excluir-resolvidos-do-banco)
9. [Perguntas Frequentes e Solução de Problemas](#9-perguntas-frequentes-e-solução-de-problemas)

---

## 1. Checklist: O que precisa estar habilitado para tudo funcionar

Antes de testar no WhatsApp, confira se estes **5 pontos** estão ligados:

| Módulo | Onde ir | O que habilitar |
|---|---|---|
| **1. Conexão WhatsApp** | Menu → **Integrações** → **WhatsApp Web** (ou **API Oficial**) | Status **Conectado** (`CONNECTED`) e, se quiser atendimento automático, **Agente IA vinculado** na conexão. |
| **2. Provedor de IA** | Menu → **Integrações** → **Open IA / Claude / Gemini / Grok** | API Key válida preenchida + chave **Ativa** (com saldo/créditos na conta do provedor). |
| **3. Agente IA configurado** | Menu → **Agente IA** → **Editar agente** | **Nome**, **Modelo** escolhido na aba **Integração**, **Regras Gerais** preenchidas e botão **Salvar** clicado. |
| **4. Ações Inteligentes ligadas** | Dentro do Agente → aba **Ações** | Adicionar e deixar com a chave **ligada (azul)** as ações que o agente vai usar (ex.: **Consultar agenda**, **Agendamento**, **Transferir chamado**, **Criar Lead**). |
| **5. Google Calendar conectado** | Menu → **Calendário** (ou **Integrações** → **Google Calendário**) | Conta Google autorizada e **Ativa**, com permissão de **leitura e gravação de eventos**. |

---

## 2. Conexões (WhatsApp Web, API Oficial e Cancelar Conexão Pendente)

### Como conectar um WhatsApp Web (QR Code)
1. Vá em **Integrações** → **WhatsApp Web** → **Administrar**.
2. Clique em **+ Criar conexão**.
3. Preencha o **Nome da conexão** (ex.: `pajo tecnologia`).
4. (Opcional) Vincule um **Agente IA** e/ou **Filas** se não usar agente direto na conexão.
5. Escaneie o **QR Code** no WhatsApp do celular em **Dispositivos conectados**.
6. Aguarde o status mudar para **Conectado**.

### Se a conexão ficar travada em "Pendente" / "Abrindo" (`PENDING` / `OPENING`)
- Não é necessário apagar a conexão e perder suas configurações de agente, fila e mensagens.
- No card da conexão pendente, clique no botão **Cancelar** para interromper a tentativa travada, aguarde alguns segundos e clique para tentar conectar / gerar novo QR Code novamente.

### Iniciando uma conversa manualmente ("Novo atendimento")
- Na tela de **Atendimento**, clique no botão **`+` (Novo atendimento)**, escolha ou cadastre o contato (DDD + número; o sistema normaliza números brasileiros e resolve o JID correto automaticamente) e escolha a conexão conectada.
- Se aparecer aviso de número inválido ou conexão desconectada, confirme em **Integrações → WhatsApp Web** se o número está **Conectado** e se o telefone do contato tem DDD válido.

---

## 3. Integrações de IA (OpenAI, Claude, Gemini e Grok)

As chaves de API ficam centralizadas em **Integrações** (não precisa digitar chave em cada agente):

1. **OpenAI (GPT):** Menu → **Integrações** → **Open IA** → cole sua chave `sk-...` → **Ativar** → **Salvar**.
2. **Anthropic (Claude):** Menu → **Integrações** → **Claude** → cole sua chave `sk-ant-...` → **Ativar** → **Salvar**.
3. **Google (Gemini):** Menu → **Integrações** → **Gemini** → cole sua chave do Google AI Studio → **Ativar** → **Salvar**.
4. **xAI (Grok):** Menu → **Integrações** → **Grok** → cole sua chave → **Ativar** → **Salvar**.

> **Dica:** Você pode manter vários provedores ativos ao mesmo tempo; cada agente escolhe qual modelo usar na aba **Integração**.

---

## 4. Google Calendar (Sincronização, Cores por Agenda, Editar e Excluir)

### Como conectar
1. Acesse **Calendário** no menu lateral (ou **Integrações → Google Calendário**).
2. Clique para conectar sua conta Google e **aceite todas as permissões** (leitura e edição de eventos no Google Calendar).
3. Ative a opção **Exibir eventos Google** no painel lateral do Calendário.

### Agendas separadas por cores
- No painel lateral do **Calendário**, aparecem todas as subagendas da sua conta Google com suas respectivas **cores** e caixas de seleção para ligar/desligar a visualização de cada agenda.
- Quando você marca/edita um evento no CRM ou no Google Calendar e clica em **Sincronizar agora**, o sistema evita duplicidade automática entre os eventos sincronizados e preserva as cores de cada agenda.

### Editar, excluir e títulos dos eventos
- Clique sobre qualquer evento no calendário para abrir **Detalhes do Evento**.
- É possível **Editar** (título, data, horário de início/fim e descrição) ou **Excluir** diretamente pelo CRM, refletindo no Google Calendar sem adicionar prefixos automáticos indesejados (como `Reunião:`) no título.

---

## 5. Agentes IA — Passo a passo e explicação de todos os parâmetros

Acesse **Agente IA** → **+ Criar agente** (ou clique no lápis de um agente existente).

> **Capacidade ampliada de texto:** o limite combinado de **Regras Gerais + Roteiro** suporta até **120.000 caracteres (~30.000 tokens)**, permitindo scripts detalhados de vários produtos sem cortar instruções no backend.

### Aba 1: Integração
Define o "cérebro" e onde o agente atua:
- **Nome do agente:** identificação interna (ex.: `Atendente Pajo`).
- **Modelo:** escolhe qual IA responde (GPT, Claude, Gemini ou Grok).
- **Responder em grupos:** quando ligado, o agente também responde em grupos (mantenha **desligado** para atendimento comercial individual).
- **Cor do cartão:** apenas visual, para diferenciar agentes na listagem.

### Aba 2: Regras Gerais + Parâmetros da barra lateral

#### Campos de identidade do agente
- **Nome / Função / Objetivo principal:** quem é o agente (ex.: *Especialista Comercial da Pajo Tecnologia*) e o que ele busca fazer (qualificar e agendar demonstração ou encaminhar para suporte).
- **Tom / Estilo de escrita / Idioma:** formal, consultivo ou amigável; mensagens curtas para WhatsApp; português BR.
- **Emojis nas respostas:** liga/desliga o uso de emojis nas falas da IA.
- **Delay de Resposta (s):** tempo de espera simulando digitação antes de enviar a resposta ao cliente (ex.: `2` a `4` segundos deixam a conversa mais natural).

#### Parâmetros de comportamento (barra lateral)
- **Objetivo do roteiro:** resumo curto do foco do funil (ex.: *Apresentar sistemas da PAJO e agendar demonstração*).
- **Tipo de atendimento:** classificação geral (comercial, suporte, misto).
- **Fluxo obrigatório:**
  - **Ligado:** a IA prioriza seguir a ordem das etapas do **Roteiro**.
  - **Desligado:** a IA conversa de forma mais livre usando as **Regras Gerais**, **FAQ** e **Base**.
- **Permitir interrupção:**
  - **Ligado (recomendado):** se o cliente fizer uma pergunta fora de ordem (preço, dúvida técnica, suporte) no meio do roteiro, a IA responde a dúvida primeiro e depois retoma de onde parou.
- **Tempo máx. resposta (s):** tempo máximo de espera pela resposta do provedor de IA antes de acionar fallback.
- **Máx. tentativas:** quantas vezes tenta reprocessar caso haja bloqueio ou erro de formato.
- **Fallback inteligente:** se uma camada falhar (ou retornar vazio), aciona automaticamente outra camada de resposta para não deixar o cliente sem resposta.
- **IA pode improvisar:**
  - **Ligado:** permite adaptar o texto ao contexto do cliente mantendo as regras.
  - **Desligado:** força maior fidelidade literal aos blocos do Roteiro.
- **IA pode transferir humano:** autoriza a IA a encaminhar o atendimento quando o cliente pedir atendente ou quando não houver base segura para responder.
- **FAQ ativo / Base ativa:** liga ou desliga a leitura das abas **FAQ** e **Base de conhecimento**.

### Aba 3: Roteiro (Como escrever corretamente)
Clique no ícone **`?`** ou aperte **`F1`** dentro da aba Roteiro para abrir o guia rápido. Regras principais:

1. **Separar etapas:** comece cada etapa com `---` em uma linha sozinha ou `# ETAPA 1 — Título`.
2. **Quebras de bolha no WhatsApp:**
   - Quebra de linha simples (`Enter` 1x) = continua na **mesma bolha**.
   - Linha em branco (`Enter` 2x) = envia em uma **nova bolha**.
   - Linha só com `-` = parágrafo com espaço na **mesma bolha**.
3. **Exemplos de resposta e ramos:**
   - Use `EXEMPLO DE RESPOSTA DO LEAD:` apenas como referência de formato (o cliente não precisa digitar igual).
   - Use `RESPOSTA:` logo abaixo para indicar o que fazer quando o cliente responder naquele sentido.
4. **Regra de ouro (Pergunta → Resposta → Próximo passo):**
   - Nunca coloque na mesma mensagem uma pergunta e a confirmação/ação que depende da resposta dela.
   - Comandos de ação (`/consultaragenda`, `/agendamento`, `/transferirchamado`) vão em **linha isolada** na etapa ou logo após o bloco `RESPOSTA:` correspondente.
5. **Contexto do roteiro (painel lateral direito):**
   - Explica para a IA **quando** seguir as etapas comerciais e **quando não** disparar a etapa 1 (por exemplo: *"Se o cliente pedir suporte ou fizer pergunta direta, responda primeiro antes de iniciar o roteiro comercial"*).

### Aba 4: Ações (Ações Inteligentes)
> **Importante:** Para criar/editar ações, o agente precisa já ter sido **salvo pelo menos uma vez**.

Cada ação tem:
- **Interruptor (Ativa/Inativa):** precisa estar **ligado** para a IA enxergar e executar a ação.
- **Botão Configurar → Aba Configuração:**
  - **Responsável:** usuário padrão do CRM atribuído ao agendamento/lead/transferência.
  - **Duração da reunião:** `30 minutos`, `45 minutos`, `1 hora`, `1h 30min` ou `2 horas` (define o tamanho do bloco reservado ao checar conflitos e ao gravar no Google Calendar).
  - **Início do expediente / Fim do expediente:** janela de horários considerados livres ao consultar a agenda (ex.: `08:00` ou `09:00` até `17:00`).
  - **Fila / Atendente / Mensagem:** na ação de transferência, define para qual fila e mensagem o cliente vai.
- **Botão Configurar → Aba Gatilhos:** frases de exemplo do que o **cliente diz** e do que o **agente diz** que ajudam a disparar ou autorizar a ação.

### Abas 5, 6 e 7: Inventário, FAQ e Base de Conhecimento
- **Inventário:** lista de produtos/serviços do catálogo, preços, estoque e modo de resposta comercial.
- **FAQ:** pares de **Pergunta** e **Resposta** curtos e diretos (ideal para dúvidas rápidas como endereço, horário humano, o que cada sistema faz).
- **Base de Conhecimento:** textos longos, URLs de sites e arquivos anexados para consulta profunda da IA.

---

## 6. Como fazer a IA consultar o Google Calendar e agendar automaticamente

Para o agente IA **checar disponibilidade no calendário** e **gravar o evento no Google Calendar conectado**, faça exatamente isto:

### Passo 1 — Conferir Google Calendar conectado
1. Vá em **Calendário** e confirme que sua conta Google está **Ativa**.
2. Caso tenha conectado há muito tempo e nunca tenha gravado eventos, desconecte e reconecte aceitando todas as permissões de **agenda e eventos**.
3. **Observação importante:** na **consulta** de horários livres, o sistema lê **todas** as subagendas visíveis da conta Google conectada + agendamentos do CRM. Na **gravação**, o sistema cria o evento automaticamente na agenda **principal (`primary`)** da conta Google conectada.

### Passo 2 — Habilitar as 2 ações obrigatórias na aba **Ações** do agente
Dentro do editor do agente → aba **Ações**, adicione e deixe **ATIVAS** estas duas ações:

1. **Consultar agenda** (slug `consultaragenda` ou `verificarAgenda`)
   - **Duração da reunião:** ex.: `30 minutos` ou `1 hora`
   - **Início do expediente:** `08:00` (ou `09:00`)
   - **Fim do expediente:** `17:00`
2. **Agendamento** (slug `agendamento`)
   - **Responsável:** selecione o atendente/consultor responsável
   - **Duração da reunião:** use a **mesma duração** configurada em *Consultar agenda*
   - **Início do expediente:** `08:00` (ou `09:00`)
   - **Fim do expediente:** `17:00`

### Passo 3 — Colocar regra de horário comercial nas **Regras Gerais**
Como o seletor de expediente usa horas inteiras e não bloqueia fins de semana sozinho, inclua nas **Regras Gerais**:

```text
AGENDAMENTO DE DEMONSTRAÇÕES:
- As demonstrações acontecem somente de segunda a sexta-feira, das 08h30 às 17h00.
- Antes de confirmar qualquer horário, sempre consulte a disponibilidade real usando a ação de consultar agenda.
- Nunca ofereça sábados, domingos ou horários fora de 08h30 às 17h00.
- Só execute o agendamento depois de saber qual sistema o cliente deseja conhecer e depois que o cliente escolher um dia e horário específico disponível.
```

### Passo 4 — Colocar as etapas corretas no **Roteiro**
Use uma etapa para **consultar** (quando o cliente fala o dia ou turno) e uma etapa/confirmação para **gravar** (quando o cliente confirma dia + horário):

```text
---
# ETAPA — CONSULTAR AGENDA PARA DEMONSTRAÇÃO
Perfeito! Podemos agendar uma demonstração do sistema com nossa equipe. 😊
Qual dia e turno (ou horário) você prefere? Nosso atendimento é de segunda a sexta-feira, das 08h30 às 17h.

EXEMPLO DE RESPOSTA DO LEAD: Quero ver amanhã à tarde / Tem horário sexta de manhã? / Verifica a agenda para dia 23
RESPOSTA: Vou verificar os horários disponíveis na nossa agenda para esse período.
/consultaragenda

---
# ETAPA — GRAVAR AGENDAMENTO NO CALENDÁRIO
Caso o cliente confirme um dia e horário específico disponível:

EXEMPLO DE RESPOSTA DO LEAD: Pode marcar quinta às 14h / Fechado para sexta às 10h
RESPOSTA: Perfeito! Vou registrar sua demonstração na nossa agenda agora mesmo.
/agendamento
```

### Passo 5 — Como testar corretamente
- Teste enviando mensagens reais **de outro número de WhatsApp** para o número conectado no CRM (não use o próprio WhatsApp conectado para mandar mensagem para si mesmo, pois mensagens `fromMe` são ignoradas pela IA).
- Sempre que testar um fluxo novo ou após editar ações/roteiro, **finalize o ticket antigo** (ou exclua na aba **Resolvidos**) para iniciar um ticket limpo sem histórico/estado antigo.

---

## 7. Diferença entre Agendar Reunião/Demonstração vs Reserva de Produto

Para não confundir na hora de configurar as ações:

| Necessidade | O que habilitar | O que faz na prática |
|---|---|---|
| **Ver horários livres/ocupados na agenda** | **Consultar agenda** (`consultar_agenda`) | Lê **CRM + Google Calendar** em tempo real e responde quais horários estão disponíveis (ou ocupados). Não cria evento. |
| **Agendar demonstração, reunião, visita ou consulta** | **Agendamento** (`agendamento`) | Valida conflito no CRM + Google Calendar, cria o agendamento no CRM e **grava automaticamente no Google Calendar (`primary`)**. |
| **Vender ou reservar produto do catálogo (preço, estoque, link)** | Aba **Inventário** + ações **Consultar produtos / Passar preço / Consultar estoque / Registrar intenção de compra** | Consulta o catálogo de produtos cadastrado no CRM, informa preço/estoque e registra interesse comercial sem misturar com agenda de reuniões. |
| **Apenas anotar tarefa interna para equipe** | **Criar atividade** (`criarAtividade`) | Cria uma atividade/tarefa interna no CRM sem agendar evento de cliente no Google Calendar. |
| **Passar para um humano** | **Transferir chamado** (`transferirChamado`) | Move o ticket para a fila/atendente configurado e **desliga a IA** naquele ticket até que ele seja encerrado. |

---

## 8. Atendimentos (Tickets): Novo Atendimento, Transferência e Excluir Resolvidos do Banco

### Abas da tela de Atendimentos
- **Atendimento:** tickets abertos em conversa (com atendente humano ou em andamento com Agente IA).
- **Aguardando:** tickets pendentes esperando atendimento/fila.
- **Grupos:** conversas de grupo (quando permitido).
- **Resolvidos:** tickets encerrados/finalizados.

### Por que o agente IA para de responder em um ticket específico?
A IA para de responder **intencionalmente** naquele ticket quando:
1. Um usuário clicou em **Aceitar** no ticket ou assumiu o atendimento manualmente.
2. A IA executou **Transferir chamado** (`/transferirchamado`) naquele ticket.
3. O contato está com **Desativar bot** ligado no cadastro.
4. Você enviou mensagem usando o **próprio número conectado** (`fromMe`).

Para a IA voltar a atender esse contato do zero, basta **finalizar o ticket** (e enviar nova mensagem de outro número).

### Como excluir tickets da aba Resolvidos do banco de dados
1. Acesse **Atendimento** → clique na aba **Resolvidos**.
2. **Para excluir 1 ticket:** passe o mouse no card do ticket resolvido e clique no **ícone de lixeira** (*Excluir ticket do banco*) → confirme em **Excluir do banco**.
3. **Para limpar todos os resolvidos visíveis (ou filtrados):** na barra superior da aba **Resolvidos**, clique em **Excluir todos** (ícone de lixeira) → confirme em **OK**. Todos os tickets resolvidos da visão atual são removidos permanentemente do banco.

---

## 9. Perguntas Frequentes e Solução de Problemas

- **O agente não respondeu ao mandar mensagem de teste:**
  1. Confira se o ticket antigo não foi assumido por um atendente ou transferido pela IA — finalize o ticket e teste novamente.
  2. Confira se você não mandou a mensagem usando o próprio WhatsApp conectado.
  3. Confira em **Integrações → WhatsApp Web** se a conexão está **Conectado** e vinculada ao agente correto.
  4. Confira em **Integrações** se a chave da IA (OpenAI / Claude / Gemini / Grok) está **Ativa** e com saldo.
- **O agente respondeu normal, mas não consultou o Google Calendar:**
  1. Confira na aba **Ações** do agente se **Consultar agenda** e **Agendamento** estão **adicionadas e ligadas (switch ativo)**.
  2. Confira se a página **Calendário** mostra a conta Google como **Ativa**.
  3. Clique em **Salvar** no agente após alterar ações ou roteiro e abra um ticket novo (finalize o anterior).
- **Conexão WhatsApp travada em "Pendente":**
  - Clique em **Cancelar** no card da conexão e conecte novamente sem precisar apagar o cadastro.
