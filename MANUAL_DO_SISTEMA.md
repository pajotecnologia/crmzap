# Manual Completo do Sistema — Passo a Passo ("Como Fazer")

Este manual explica, passo a passo e em linguagem simples, **como configurar e operar cada módulo do sistema do zero**, **o que precisa estar habilitado antes** e **para que serve cada parâmetro**.

> No sistema web, este mesmo guia interativo (com busca e índice rápido) fica em **Menu → Ajuda (`/helps`)** ou pelo botão **Abrir Manual Completo** dentro de **Novidades**.

---

## Sumário Rápido ("Quero configurar...")

1. [Primeiros Passos — Checklist geral do que habilitar](#1-primeiros-passos--checklist-geral-do-que-habilitar)
2. [Conexões WhatsApp (WhatsApp Web, API Oficial e Cancelar Pendente)](#2-conexões-whatsapp-whatsapp-web-api-oficial-e-cancelar-pendente)
3. [Integrações de IA (OpenAI, Claude, Gemini e Grok)](#3-integrações-de-ia-openai-claude-gemini-e-grok)
4. [FlowBuilder (Passo a Passo completo + Todos os Blocos/Nós)](#4-flowbuilder-passo-a-passo-completo--todos-os-blocosnós)
5. [Ativar Fluxos no WhatsApp (Campanhas de Fluxo e Fluxos Padrão)](#5-ativar-fluxos-no-whatsapp-campanhas-de-fluxo-e-fluxos-padrão)
6. [Agente IA — Passo a passo e todos os parâmetros explicados](#6-agente-ia--passo-a-passo-e-todos-os-parâmetros-explicados)
7. [Google Calendar (Cores por agenda, Editar, Excluir e Sincronização)](#7-google-calendar-cores-por-agenda-editar-excluir-e-sincronização)
8. [Fazer a IA consultar a agenda e gravar no Google Calendar](#8-fazer-a-ia-consultar-a-agenda-e-gravar-no-google-calendar)
9. [Diferença entre Consultar Agenda, Agendamento, Reserva de Produto e Atividade](#9-diferença-entre-consultar-agenda-agendamento-reserva-de-produto-e-atividade)
10. [Filas & Chatbot](#10-filas--chatbot)
11. [Atendimentos, Respostas Rápidas e Excluir da aba Resolvidos](#11-atendimentos-respostas-rápidas-e-excluir-da-aba-resolvidos)
12. [Campanhas em Massa e Listas de Contatos](#12-campanhas-em-massa-e-listas-de-contatos)
13. [Contatos, Tags, Kanban, Leads e Vendas, Atividades e Projetos](#13-contatos-tags-kanban-leads-e-vendas-atividades-e-projetos)
14. [Usuários, Horários de Funcionamento, Configurações e API & MCP](#14-usuários-horários-de-funcionamento-configurações-e-api--mcp)
15. [Solução de Problemas](#15-solução-de-problemas)

---

## 1. Primeiros Passos — Checklist geral do que habilitar

Antes de testar qualquer atendimento automático, siga esta ordem:

1. **Criar Filas:** **Atendimento → Filas & Chatbot** → crie os setores (ex.: *Comercial*, *Suporte*).
2. **Conectar WhatsApp:** **Integrações → WhatsApp Web** (ou API Oficial) → **Administrar → + Criar conexão**.
3. **Configurar Provedor de IA (se usar IA):** **Integrações → Open IA / Claude / Gemini / Grok** → cole e ative a chave.
4. **Criar Agente IA ou Fluxo no FlowBuilder:** configure em **Agente IA** ou **Automações → Flow Builder**.
5. **Vincular na Conexão ou Gatilho:** ligue o Agente IA na conexão WhatsApp, ou vincule o FlowBuilder em **Campanhas de Fluxo** / **Fluxos Padrão** / **Conexão**.
6. **Conectar Google Calendar (se for agendar):** **Calendário** → autorize a conta Google.
7. **Testar com outro número:** envie mensagem de outro WhatsApp (não do próprio WhatsApp conectado).

---

## 2. Conexões WhatsApp (WhatsApp Web, API Oficial e Cancelar Pendente)

### Passo a passo
1. Acesse **Integrações → WhatsApp Web → Administrar → + Criar conexão**.
2. Preencha o **Nome da conexão** e defina se é padrão.
3. (Opcional) Vincule um **Agente IA** diretamente na conexão (ou deixe vazio caso queira rodar **Filas/Chatbot/FlowBuilder** puros).
4. Salve, clique em **QR Code** e escaneie no celular em **WhatsApp → Dispositivos conectados**.
5. Aguarde o status **Conectado**.

### Se a conexão ficar travada em "Pendente" / "Abrindo"
- Clique no botão **Cancelar** no próprio card da conexão para interromper a tentativa travada **sem apagar** filas, agente nem histórico, e tente conectar novamente.

---

## 3. Integrações de IA (OpenAI, Claude, Gemini e Grok)

1. Acesse **Integrações**.
2. Escolha o provedor desejado (**Open IA**, **Claude**, **Gemini** ou **Grok**).
3. Cole a API Key válida, marque como **Ativo** e clique em **Salvar**.
4. Cada Agente IA escolhe individualmente qual modelo usar na sua aba **Integração**.

---

## 4. FlowBuilder (Passo a Passo completo + Todos os Blocos/Nós)

### Pré-requisitos
- Usuário com permissão para **Automações**.
- Conexão WhatsApp conectada; se o fluxo transferir para setores ou aplicar tags, crie-os antes em **Filas & Chatbot** e **Tags**.

### Passo a passo para montar um fluxo
1. Acesse **Automações → Flow Builder → + (Novo fluxo)**, informe o nome e abra o editor.
2. **Bloco Início (Básicos):** todo fluxo parte do nó **Início**. Ligue a saída dele no primeiro bloco do fluxo.
3. **Blocos de Conteúdo (Conteúdo):**
   - **Conteúdo:** envia sequência combinada de texto, imagem, áudio e vídeo.
   - **Texto:** envia mensagem de texto simples.
4. **Blocos de Interação (Interação):**
   - **Menu:** cria opções numeradas; cada opção gera uma saída própria no card para ligar a um caminho diferente.
   - **Input:** faz uma pergunta e salva a resposta do cliente em variável (ex.: `{{nome}}`, `{{cpf}}`).
   - **Intervalo:** pausa a execução por X segundos antes do próximo passo.
5. **Blocos de Lógica (Lógica):**
   - **Randomizador:** divide o fluxo por porcentagem entre caminhos alternativos.
6. **Blocos de Sistema (Sistema):**
   - **Filas:** envia o ticket para uma fila de atendimento.
   - **Tags / Remover Tag:** adiciona ou remove etiquetas do contato automaticamente.
   - **Trocar Flow:** direciona a conversa para outro fluxo do FlowBuilder.
   - **Atendente:** transfere para atendimento humano e encerra o fluxo automático naquele ponto.
7. **Blocos de Integrações (Integrações):**
   - **Variável:** define variáveis globais no fluxo.
   - **HTTP Request:** faz requisições GET/POST para APIs externas e salva campos da resposta em variáveis.
   - **Gemini / OpenAI:** aciona blocos de IA dentro do fluxo.
8. **Ligar e Salvar:** arraste da bolinha de saída de um bloco até a entrada do próximo e clique em **Salvar** no topo.
9. **Vincular para funcionar:** acesse **Automações → Campanhas de Fluxo**, **Automações → Fluxos Padrão** ou **Conexão** para definir quando esse fluxo inicia.

---

## 5. Ativar Fluxos no WhatsApp (Campanhas de Fluxo e Fluxos Padrão)

1. **Por palavra-chave (Campanhas de Fluxo):**
   - Vá em **Automações → Campanhas de Fluxo → + Nova campanha de fluxo**.
   - Selecione a **Conexão**, o **Fluxo**, cadastre as **frases/palavras-chave** de disparo e deixe **Ativa**.
2. **Padrão de entrada / fallback (Fluxos Padrão):**
   - Vá em **Automações → Fluxos Padrão** e defina o fluxo de boas-vindas e o fluxo padrão quando não casar com palavra-chave.
3. **Atenção:** se a conexão tiver um **Agente IA** vinculado diretamente nela, o Agente IA tem prioridade sobre fluxos genéricos.

---

## 6. Agente IA — Passo a passo e todos os parâmetros explicados

> **Capacidade ampliada:** **Regras Gerais + Roteiro** aceitam até **120.000 caracteres (~30.000 tokens)**.

### Passo a passo
1. Vá em **Agente IA → + Criar agente** (ou clique em editar).
2. **Aba Integração:** defina **Nome**, **Modelo** (GPT, Claude, Gemini ou Grok) e **Responder em grupos** (deixe desligado para atendimento individual).
3. **Aba Regras Gerais:** preencha **Nome**, **Função**, **Objetivo principal**, **Tom**, **Idioma**, **Estilo de escrita**, **Emojis** e **Delay de Resposta** (`2` a `4s`).
4. **Parâmetros da barra lateral (Regras Gerais):**
   - **Fluxo obrigatório:** ligado segue etapas do Roteiro; desligado conversa livremente.
   - **Permitir interrupção:** ligado responde dúvidas fora de ordem (preço, suporte) e depois retoma o roteiro.
   - **Tempo máx. resposta / Máx. tentativas / Fallback inteligente:** evita silêncio caso um modelo falhe ou demore.
   - **IA pode improvisar:** ligado adapta texto ao contexto; desligado prioriza texto literal do roteiro.
   - **IA pode transferir humano:** autoriza encaminhamento automático quando pedido ou sem base segura.
   - **FAQ ativo / Base ativa:** habilita consulta às abas **FAQ** e **Base de Conhecimento**.
5. **Salve o agente 1x** para habilitar a aba **Ações**.
6. **Aba Roteiro:** separe etapas com `---` ou `# ETAPA 1`; linha em branco cria nova bolha; comandos (`/consultaragenda`, `/agendamento`, `/transferirchamado`) vão em linha isolada após `RESPOSTA:`. Preencha **Contexto do roteiro** na lateral.
7. **Aba Ações:** adicione e ligue (**switch azul**) as ações desejadas e preencha **Responsável**, **Fila**, **Duração da reunião** e **Início/Fim do expediente**.
8. **Abas Inventário / FAQ / Base de Conhecimento:** alimente catálogo, perguntas rápidas e textos/arquivos da empresa.
9. **Salve** e vincule o agente na **Conexão WhatsApp** em **Integrações → WhatsApp Web**.

---

## 7. Google Calendar (Cores por agenda, Editar, Excluir e Sincronização)

1. Acesse **Calendário** no menu lateral.
2. Conecte sua conta Google aceitando **todas** as permissões (leitura + gravação).
3. Ligue **Exibir eventos Google** no painel lateral para ver cada subagenda separada por sua **cor** original.
4. Clique em qualquer evento para abrir **Detalhes do Evento**, **Editar** título/horário/descrição ou **Excluir** (sem prefixo automático `Reunião:`).
5. Clique em **Sincronizar agora** quando quiser puxar atualizações externas sem duplicar eventos.

---

## 8. Fazer a IA consultar a agenda e gravar no Google Calendar

1. Garanta que o **Calendário** está conectado e **Ativo**.
2. No Agente IA → aba **Ações**, adicione e deixe **ATIVAS**:
   - **Consultar agenda** (`consultaragenda`): lê todas as subagendas visíveis do Google + CRM.
   - **Agendamento** (`agendamento`): verifica conflito e grava o evento no CRM e na agenda principal (`primary`) do Google.
3. Configure nas duas ações o mesmo **Responsável**, a mesma **Duração da reunião** (`30min`–`2h`), **Início do expediente** (ex.: `08:00`) e **Fim do expediente** (ex.: `17:00`).
4. Nas **Regras Gerais**, escreva os dias e horários permitidos (ex.: *segunda a sexta-feira, das 08h30 às 17h00*).
5. No **Roteiro**, coloque `/consultaragenda` na etapa que pede dia/turno e `/agendamento` na etapa de confirmação de dia + horário.

---

## 9. Diferença entre Consultar Agenda, Agendamento, Reserva de Produto e Atividade

- **Consultar agenda:** só lê horários livres/ocupados no CRM + Google Calendar.
- **Agendamento:** grava reunião/demonstração/visita no CRM + Google Calendar.
- **Reserva / Venda de Produto:** usa aba **Inventário** + ações **Consultar produtos / Passar preço / Consultar estoque / Registrar intenção de compra**.
- **Criar atividade:** cria tarefa interna em **Atividades** (não marca cliente no Google Calendar).
- **Transferir chamado:** move o ticket para fila/atendente humano e desliga a IA naquele ticket.

---

## 10. Filas & Chatbot

1. Acesse **Atendimento → Filas & Chatbot → + Adicionar fila**.
2. Defina **Nome**, **Cor**, **Horários** e mensagens da fila.
3. Vincule os atendentes que terão acesso à fila em **Usuários**.
4. Associe a fila na **Conexão** ou nas ações de transferência do Agente IA / FlowBuilder.

---

## 11. Atendimentos, Respostas Rápidas e Excluir da aba Resolvidos

1. Acesse **Atendimento → Painel** (abas **Atendimento**, **Aguardando**, **Grupos**, **Resolvidos**).
2. Use **`+`** na barra de busca para iniciar novo atendimento escolhendo contato e conexão.
3. Digite **`/`** no campo de texto para inserir atalhos de **Atendimento → Respostas Rápidas**.
4. Na aba **Resolvidos**, você pode apagar **1 ticket** do banco pela lixeira do card ou usar **Excluir todos** na barra superior para limpar tickets resolvidos em massa.

---

## 12. Campanhas em Massa e Listas de Contatos

1. **Campanhas → Listas de Contatos:** crie uma lista e importe seu CSV/planilha (ou adicione contatos).
2. **Campanhas → Configurações:** ajuste intervalos entre disparos e pausas de segurança.
3. **Campanhas → Campanhas → + Nova campanha:** selecione lista, conexão, data/hora e mensagens em variações (ou template Meta em **Templates Meta** na API Oficial).

---

## 13. Contatos, Tags, Kanban, Leads e Vendas, Atividades e Projetos

- **Tags:** crie etiquetas em **Atendimento → Tags** para organizar contatos e alimentar colunas em **Kanban**.
- **Leads e Vendas:** acompanhe oportunidades comerciais criadas manualmente ou pela ação **Criar Lead** da IA.
- **Atividades e Projetos:** controle tarefas internas e implantações de clientes.
- **Contatos:** gerencie dados, carteiras e importação em massa.

---

## 14. Usuários, Horários de Funcionamento, Configurações e API & MCP

- **Usuários:** cadastre atendentes, perfis (Admin/Usuário) e vincule filas/conexões.
- **Configurações:** ajuste expediente da empresa, NPS, LGPD e carteira de clientes.
- **API & MCP (`Mais → API & MCP`):** gere API Keys com escopos para integrar n8n, Zapier, ERPs e clientes MCP.

---

## 15. Solução de Problemas

- **Agente IA não respondeu:** finalize o ticket antigo e teste de outro WhatsApp; confirme conexão **Conectado** com agente vinculado e chave de IA **Ativa** com saldo.
- **Não consultou/gravou no Google Calendar:** confirme **Consultar agenda** e **Agendamento** ativas na aba **Ações**, Calendário ativo e agente salvo antes do teste.
- **FlowBuilder não disparou:** confira seta saindo de **Início**, fluxo salvo e vínculo em **Campanhas de Fluxo**, **Fluxos Padrão** ou **Conexão** (sem Agente IA na frente).
- **Conexão em Pendente:** clique em **Cancelar** no card e conecte novamente.
