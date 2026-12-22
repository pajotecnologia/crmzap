/**
 * Manual Completo do Sistema — Guia Passo a Passo ("Como fazer cada coisa")
 * Exibido na página /helps (Ajuda / Manual do Sistema).
 */

export const SYSTEM_MANUAL_INTRO =
  "Escolha abaixo o que você deseja configurar ou clique em uma categoria. Cada guia mostra o que precisa estar habilitado, o passo a passo na tela e para que serve cada parâmetro.";

export const SYSTEM_MANUAL_CATEGORIES = [
  { id: "all", label: "Tudo" },
  { id: "setup", label: "Primeiros Passos" },
  { id: "flowbuilder", label: "FlowBuilder & Automações" },
  { id: "ai", label: "Agente IA & Calendário" },
  { id: "tickets", label: "Atendimento & Filas" },
  { id: "campaigns_crm", label: "Campanhas & CRM" },
  { id: "admin", label: "Configurações & API" },
];

export const SYSTEM_MANUAL_SECTIONS = [
  {
    id: "checklist-geral",
    category: "setup",
    quickLabel: "Por onde começar (Checklist)",
    title: "1. Primeiros Passos — O que habilitar para tudo funcionar",
    summary:
      "Ordem recomendada de configuração inicial antes de colocar clientes reais para conversar.",
    prerequisites: [
      "Ter acesso ao painel com perfil Administrador (ou permissões habilitadas no usuário).",
    ],
    steps: [
      "Passo 1 — Criar Setores (Filas): acesse Atendimento → Filas & Chatbot e cadastre pelo menos uma fila (ex.: Comercial, Suporte).",
      "Passo 2 — Conectar o WhatsApp: acesse Integrações → WhatsApp Web (ou API Oficial) → Administrar → + Criar conexão e conecte seu número.",
      "Passo 3 — Configurar Provedores de IA (se usar Agente IA): em Integrações, ative a chave da OpenAI, Claude, Gemini ou Grok.",
      "Passo 4 — Criar Agente IA ou Fluxo no FlowBuilder: monte seu atendimento automático em Agente IA ou em Automações → Flow Builder.",
      "Passo 5 — Vincular na Conexão ou Fila: ligue o Agente IA ou o Fluxo na conexão WhatsApp (ou na fila) e salve.",
      "Passo 6 — Conectar Google Calendar (se for agendar): acesse Calendário e autorize sua conta Google.",
      "Passo 7 — Testar com outro número: envie mensagem de um WhatsApp diferente do número conectado para validar todo o fluxo.",
    ],
    parameters: [
      {
        name: "Teste com outro número",
        desc: "Mensagens enviadas pelo próprio WhatsApp conectado (fromMe) são ignoradas pela automação para evitar loops.",
      },
    ],
    tip: "Sempre que alterar fluxos, ações ou roteiro do agente, finalize o ticket de teste antigo na tela de Atendimentos antes de testar de novo.",
  },

  {
    id: "conexoes-whatsapp",
    category: "setup",
    quickLabel: "Conectar WhatsApp Web / Oficial",
    title: "2. Como configurar Conexões (WhatsApp Web, API Oficial e Cancelar Pendente)",
    summary:
      "Conectar seu número de WhatsApp no sistema, vincular agente/fila e destravar conexões pendentes.",
    prerequisites: [
      "Celular com WhatsApp ativo (para WhatsApp Web) ou conta Meta Business configurada (para API Oficial).",
    ],
    steps: [
      "Passo 1: No menu lateral, clique em Integrações.",
      "Passo 2: No card WhatsApp Web, clique em Administrar → + Criar conexão.",
      "Passo 3: Informe o Nome da conexão (ex.: Atendimento Pajo) e defina se ela será padrão.",
      "Passo 4 (Opcional): Na própria conexão, escolha qual Agente IA vai responder automaticamente ou quais Filas / Fluxos padrão serão usados.",
      "Passo 5: Salve e clique no botão QR Code. No celular, abra WhatsApp → Dispositivos conectados → Conectar dispositivo e aponte a câmera.",
      "Passo 6: Aguarde o selo verde Conectado aparecer no card.",
      "Passo 7 (Se travar em Pendente/Abrindo): clique no botão Cancelar no próprio card da conexão. Isso interrompe a tentativa travada sem apagar filas, agentes nem histórico.",
    ],
    parameters: [
      {
        name: "Agente IA na conexão",
        desc: "Quando vinculado diretamente na conexão, o Agente IA assume o atendimento inicial antes de menus manuais de fila.",
      },
      {
        name: "Mensagem de saudação / despedida / avaliação",
        desc: "Textos padrão enviados ao abrir menu, encerrar atendimento ou pedir nota (NPS) quando não estiver usando Agente IA exclusivo.",
      },
      {
        name: "Fluxos vinculados (Boas-vindas / Sem frase)",
        desc: "Permitem acionar automaticamente um fluxo criado no FlowBuilder quando entra nova mensagem.",
      },
    ],
    tip: "Na tela de Atendimento → + (Novo atendimento), basta informar DDD + número; o sistema normaliza dígitos brasileiros automaticamente.",
  },

  {
    id: "integracoes-ia",
    category: "setup",
    quickLabel: "Configurar OpenAI / Claude / Gemini",
    title: "3. Como configurar Integrações de IA (OpenAI, Claude, Gemini e Grok)",
    summary:
      "Onde cadastrar e ativar as chaves de API que alimentam seus Agentes IA e blocos do FlowBuilder.",
    prerequisites: [
      "Conta ativa e API Key com créditos/faturamento liberado no provedor desejado.",
    ],
    steps: [
      "Passo 1: No menu lateral, clique em Integrações.",
      "Passo 2: Localize o card do provedor desejado: Open IA (GPT), Claude (Anthropic), Gemini (Google) ou Grok (xAI).",
      "Passo 3: Clique para configurar, cole sua API Key e marque a chave como Ativa.",
      "Passo 4: Escolha o modelo padrão se solicitado e clique em Salvar.",
      "Passo 5: Repita se quiser manter mais de um provedor ativo — cada Agente IA escolhe qual modelo usar individualmente.",
    ],
    parameters: [
      {
        name: "Status Ativo",
        desc: "Mesmo com a chave colada, o agente só consegue responder se o provedor estiver ativado e com saldo na conta do provedor.",
      },
    ],
    tip: "Se o agente ficar mudo ou avisar erro de API Key, confira saldo na OpenAI/Anthropic/Google e se não há espaço extra ao colar a chave.",
  },

  {
    id: "flowbuilder-passo-a-passo",
    category: "flowbuilder",
    quickLabel: "Configurar o FlowBuilder",
    title: "4. Como configurar o FlowBuilder (Passo a Passo completo)",
    summary:
      "Monte fluxos visuais de atendimento automático ligando blocos de mensagem, menus, perguntas, filas, tags, HTTP e IA.",
    prerequisites: [
      "Permissão de acesso a Automações habilitada no usuário.",
      "Conexão WhatsApp conectada; se for transferir ou marcar tags/filas, cadastre antes em Filas & Chatbot e Tags.",
    ],
    steps: [
      "Passo 1 — Abrir e criar o fluxo: no menu lateral, vá em Automações → Flow Builder → clique no botão + (Novo fluxo), dê um nome (ex.: Atendimento Inicial) e clique para abrir o editor visual.",
      "Passo 2 — Conferir o nó Início (categoria Básicos): todo fluxo começa a partir do bloco Início. Nunca apague a conexão de saída dele.",
      "Passo 3 — Adicionar blocos de conteúdo (categoria Conteúdo): clique em Conteúdo (envia texto, imagem, áudio ou vídeo em sequência) ou Texto (mensagem simples). Clique no bloco criado para editar o conteúdo e anexar mídias.",
      "Passo 4 — Adicionar interação com o cliente (categoria Interação): adicione Menu (exibe opções numeradas para o cliente escolher e cria uma saída diferente para cada opção), Input (faz uma pergunta e salva a resposta do cliente em uma variável) ou Intervalo (pausa alguns segundos antes do próximo bloco).",
      "Passo 5 — Adicionar regras e divisão (categoria Lógica): use Randomizador para dividir porcentagens entre caminhos diferentes (ex.: 50% atendente A / 50% atendente B).",
      "Passo 6 — Adicionar ações do CRM (categoria Sistema): use Filas (direciona para um setor), Tags / Remover Tag (etiqueta o contato automaticamente), Trocar Flow (salta para outro fluxo) ou Atendente (transfere para humano/encerra etapa do bot).",
      "Passo 7 — Adicionar integrações externas ou IA no meio do fluxo (categoria Integrações): use Variável (grava variável global), HTTP Request (consulta/envia dados via API externa e salva retorno em variáveis), OpenAI ou Gemini.",
      "Passo 8 — Ligar os blocos com setas e Salvar: arraste da bolinha de saída de um bloco até a bolinha de entrada do próximo. Ao concluir, clique em Salvar no topo do editor.",
      "Passo 9 — Ativar o disparo do fluxo: um fluxo salvo só roda quando é vinculado! Escolha onde dispará-lo em Automações → Campanhas de Fluxo (por palavra-chave), Automações → Fluxos Padrão (boas-vindas / fallback), ou diretamente na Conexão / Campanha.",
    ],
    parameters: [
      {
        name: "Conteúdo vs Texto",
        desc: "Texto envia apenas texto; Conteúdo permite combinar texto, imagem, áudio e vídeo no mesmo bloco.",
      },
      {
        name: "Menu (Saídas por opção)",
        desc: "Cada opção adicionada no Menu cria um conector específico na lateral direita do card para você ligar no destino correspondente.",
      },
      {
        name: "Input (Coletar resposta)",
        desc: "Pausa o fluxo esperando a resposta do cliente e salva em uma variável (ex.: {{nome}}, {{cpf}}) para usar nos blocos seguintes ou em HTTP Request.",
      },
      {
        name: "HTTP Request",
        desc: "Configura URL, método (GET/POST), headers e body JSON; permite salvar campos da resposta em variáveis do fluxo.",
      },
      {
        name: "Intervalo",
        desc: "Aguarda X segundos entre blocos para simular digitação natural ou dar respiro entre mensagens.",
      },
      {
        name: "Atendente / Filas",
        desc: "Transfere o ticket para atendimento humano ou fila específica e interrompe o fluxo automático naquele ponto.",
      },
    ],
    tip: "Se você criou o fluxo mas ele não dispara no WhatsApp, quase sempre faltou o Passo 9 (vincular em Campanhas de Fluxo, Fluxos Padrão ou na Conexão) ou faltou ligar a seta saindo do bloco Início.",
  },

  {
    id: "campanhas-fluxo-e-padrao",
    category: "flowbuilder",
    quickLabel: "Disparar Fluxo por Palavra-chave / Padrão",
    title: "5. Como ativar Fluxos no WhatsApp (Campanhas de Fluxo e Fluxos Padrão)",
    summary:
      "Ligue seus fluxos do FlowBuilder para iniciar por palavra-chave ou automaticamente ao receber novas mensagens.",
    prerequisites: [
      "Pelo menos um fluxo criado e salvo em Automações → Flow Builder.",
      "Conexão WhatsApp conectada.",
    ],
    steps: [
      "Passo 1 (Disparo por palavra-chave): vá em Automações → Campanhas de Fluxo → + Nova campanha de fluxo.",
      "Passo 2: Dê um nome, selecione a Conexão WhatsApp, selecione o Fluxo do FlowBuilder desejado e cadastre as Frases/Palavras-chave que disparam esse fluxo (ex.: orçamento, oi, suporte) + tipo de correspondência (exata ou contém) e clique em Salvar (mantenha Ativa).",
      "Passo 3 (Disparo automático padrão): vá em Automações → Fluxos Padrão.",
      "Passo 4: Defina o Fluxo de Boas-vindas (para primeiro contato/abertura) e/ou o Fluxo de Resposta Padrão (quando nenhuma palavra-chave casar) e salve.",
    ],
    parameters: [
      {
        name: "Conexão com Agente IA vs FlowBuilder",
        desc: "Se a conexão WhatsApp já tiver um Agente IA vinculado diretamente nela, o Agente IA assume prioridade sobre fluxos genéricos de conexão. Para rodar FlowBuilder puro, deixe o campo Agente IA da conexão vazio.",
      },
    ],
    tip: "Use Campanhas de Fluxo quando quiser gatilhos diferentes por anúncio/palavra (ex.: 'QUERO IMOB' abre fluxo IMOB; 'QUERO SGH' abre fluxo SGH).",
  },

  {
    id: "agente-ia-completo",
    category: "ai",
    quickLabel: "Configurar Agente IA do zero",
    title: "6. Como configurar o Agente IA (Passo a Passo + Todos os Parâmetros)",
    summary:
      "Crie seu atendente inteligente com roteiro comercial, regras, ações no CRM/Agenda e base de conhecimento.",
    prerequisites: [
      "Pelo menos um provedor de IA ativo em Integrações (OpenAI, Claude, Gemini ou Grok).",
      "Conexão WhatsApp conectada.",
    ],
    steps: [
      "Passo 1 — Criar o agente: acesse Agente IA no menu lateral → + Criar agente (ou edite um existente no lápis).",
      "Passo 2 — Aba Integração: preencha Nome do agente, escolha o Modelo (GPT, Claude, Gemini ou Grok) e defina se responde em grupos (recomendado: desligado).",
      "Passo 3 — Aba Regras Gerais: preencha Nome, Função, Objetivo principal, Tom, Idioma, Estilo de escrita, Emojis e Delay de Resposta (2 a 4s). Escreva regras claras (horário humano, postura, quando transferir).",
      "Passo 4 — Barra lateral de parâmetros (Regras Gerais): ajuste Fluxo obrigatório, Permitir interrupção, Fallback inteligente, IA pode improvisar, IA pode transferir humano, FAQ ativo e Base ativa.",
      "Passo 5 — Clique em Salvar uma vez: isso cria o ID do agente e libera o cadastro das Ações Inteligentes.",
      "Passo 6 — Aba Roteiro: monte as etapas separadas por --- ou # ETAPA 1, usando linha em branco para novas bolhas no WhatsApp e /comandos em linha isolada (ex.: /consultaragenda, /agendamento, /transferirchamado). Preencha também o Contexto do roteiro na lateral.",
      "Passo 7 — Aba Ações: adicione e ative (switch azul) as ações desejadas (Consultar agenda, Agendamento, Transferir chamado, Criar Lead, etc.) e configure Responsável, Fila, Duração e Expediente.",
      "Passo 8 — Abas FAQ, Base de Conhecimento e Inventário (opcional): adicione perguntas/respostas rápidas, textos/PDFs/links da empresa ou catálogo de produtos.",
      "Passo 9 — Salvar e vincular na Conexão: clique em Salvar no agente; depois vá em Integrações → WhatsApp Web → editar conexão → selecione o Agente IA → Salvar.",
    ],
    parameters: [
      {
        name: "Capacidade ampliada (~30.000 tokens)",
        desc: "O campo combinado de Regras Gerais + Roteiro suporta até 120.000 caracteres (~30.000 tokens), comportando catálogos e scripts extensos de vários sistemas.",
      },
      {
        name: "Delay de Resposta (s)",
        desc: "Simula tempo de leitura e digitação no WhatsApp antes de enviar a resposta (ex.: 2 ou 3 segundos).",
      },
      {
        name: "Fluxo obrigatório",
        desc: "Ligado prioriza seguir a sequência das etapas do Roteiro; desligado conversa de modo livre consultando Regras, FAQ e Base.",
      },
      {
        name: "Permitir interrupção",
        desc: "Ligado permite que a IA responda uma pergunta paralela do cliente (ex.: preço ou dúvida de suporte) no meio do funil e depois retome.",
      },
      {
        name: "Fallback inteligente / Tempo máx. / Máx. tentativas",
        desc: "Evita que o cliente fique sem resposta se o modelo principal demorar ou falhar no formato.",
      },
      {
        name: "IA pode improvisar",
        desc: "Ligado adapta a resposta ao contexto do cliente; desligado segue o texto literal do roteiro.",
      },
      {
        name: "IA pode transferir humano",
        desc: "Permite acionar a transferência para fila/atendente quando o cliente pedir humano ou faltar informação segura.",
      },
      {
        name: "FAQ ativo / Base ativa",
        desc: "Habilita a consulta automática às abas FAQ e Base de Conhecimento durante a conversa.",
      },
    ],
    tip: "No Roteiro, nunca coloque pergunta e confirmação de ação na mesma etapa. Separe: Etapa A pergunta e consulta (/consultaragenda) → Etapa B confirma e grava (/agendamento).",
  },

  {
    id: "google-calendar-crm",
    category: "ai",
    quickLabel: "Sincronizar Google Calendar",
    title: "7. Como configurar o Google Calendar (Cores, Edição, Exclusão e Sincronização)",
    summary:
      "Integre sua agenda Google ao CRM para visualizar subagendas por cores e editar/excluir eventos sem duplicidade.",
    prerequisites: [
      "Conta Google com Google Calendar ativo.",
    ],
    steps: [
      "Passo 1: No menu lateral, clique em Calendário.",
      "Passo 2: Clique para conectar sua conta Google e aceite TODAS as permissões solicitadas (visualizar, criar e editar eventos).",
      "Passo 3: Na barra lateral direita do Calendário, ative a chave Exibir eventos Google.",
      "Passo 4: Em Agendas, marque/desmarque cada subagenda do Google para enxergar os compromissos separados pelas cores originais.",
      "Passo 5: Para editar ou excluir um evento, clique sobre ele no calendário para abrir Detalhes do Evento → clique em Editar ou Excluir.",
      "Passo 6: Sempre que alterar algo direto no Google Calendar, clique em Sincronizar agora para atualizar sem duplicar eventos nem colocar prefixo automático no título.",
    ],
    parameters: [
      {
        name: "Leitura multiagenda vs Gravação",
        desc: "O CRM lê horários ocupados de todas as agendas marcadas/visíveis da conta conectada. Novos agendamentos automáticos são gravados na agenda principal (primary).",
      },
    ],
    tip: "Se você conectou o Google há bastante tempo apenas para leitura, desconecte e reconecte uma vez aceitando todas as caixas de permissão.",
  },

  {
    id: "ia-consultar-e-agendar",
    category: "ai",
    quickLabel: "IA checar e gravar no Calendário",
    title: "8. Como fazer o Agente IA consultar a agenda e gravar no Google Calendar",
    summary:
      "Passo a passo exato para a IA checar disponibilidade em tempo real e salvar a reunião no Google Calendar.",
    prerequisites: [
      "Calendário conectado e Ativo no menu Calendário.",
      "Agente IA já salvo pelo menos uma vez.",
    ],
    steps: [
      "Passo 1: Abra o Agente IA → clique na aba Ações.",
      "Passo 2: Adicione a ação Consultar agenda (slug consultaragenda) e deixe o interruptor ATIVO (azul).",
      "Passo 3: Adicione a ação Agendamento (slug agendamento) e deixe o interruptor ATIVO (azul).",
      "Passo 4: Clique em Configurar nas duas ações e preencha os mesmos parâmetros: Responsável (usuário do CRM), Duração da reunião (ex.: 30min ou 1h), Início do expediente (ex.: 08:00 ou 09:00) e Fim do expediente (ex.: 17:00).",
      "Passo 5: Nas Regras Gerais do agente, escreva explicitamente os dias e horários permitidos (ex.: segunda a sexta-feira, das 08h30 às 17h00; consultar agenda antes de confirmar).",
      "Passo 6: No Roteiro, coloque /consultaragenda na etapa que pede dia/turno ao cliente e /agendamento na etapa em que o cliente confirma dia e horário disponível.",
      "Passo 7: Clique em Salvar no agente, finalize tickets antigos de teste e envie mensagem de outro WhatsApp pedindo um horário.",
    ],
    parameters: [
      {
        name: "Consultar agenda (/consultaragenda)",
        desc: "Lê compromissos do CRM e eventos do Google Calendar para responder horários livres e ocupados na data pedida. Não grava evento.",
      },
      {
        name: "Agendamento (/agendamento)",
        desc: "Verifica conflito naquele horário, cria o agendamento no CRM e grava o evento na agenda principal do Google Calendar.",
      },
      {
        name: "Duração da reunião & Expediente",
        desc: "Define o tamanho de cada horário bloqueado (30min a 2h) e o limite inicial/final de horários livres informados ao cliente.",
      },
    ],
    tip: "Ao testar: primeiro pergunte 'tem horário amanhã às 14h?' (aciona Consultar agenda); depois responda 'sim' ou 'pode marcar' (aciona Agendamento e grava no Google Calendar).",
  },

  {
    id: "diferenca-acoes-ia",
    category: "ai",
    quickLabel: "Diferença: Agendar Reunião vs Reserva",
    title: "9. Diferença entre Consultar Agenda, Agendamento, Reserva de Produto e Atividade",
    summary:
      "Qual ação escolher para não misturar agenda do Google Calendar com reserva de produto ou tarefas internas.",
    steps: [
      "1. Consultar agenda: apenas lê horários disponíveis/ocupados no CRM e no Google Calendar. Não cria compromisso.",
      "2. Agendamento: agenda reuniões, demonstrações ou atendimentos com data/hora, gravando no CRM e no Google Calendar.",
      "3. Reserva / Venda de Produto (Inventário): cadastre na aba Inventário e ligue Consultar produtos, Passar preço, Consultar estoque e Registrar intenção de compra.",
      "4. Criar atividade: registra uma tarefa interna para sua equipe na aba Atividades, sem enviar/marcar evento de reunião de cliente no Google Calendar.",
      "5. Criar Lead / Criar Contato: salva ou atualiza dados silenciosamente no CRM em paralelo à conversa.",
      "6. Transferir chamado: move o ticket para a fila/atendente configurado e pausa a IA naquele ticket.",
    ],
    tip: "Não use a ação Agendamento para encomendas sem horário marcado; para produtos e orçamentos use Inventário + Criar Lead/Atividade.",
  },

  {
    id: "filas-e-chatbot",
    category: "tickets",
    quickLabel: "Configurar Filas & Chatbot",
    title: "10. Como configurar Filas & Chatbot",
    summary:
      "Crie setores (Comercial, Suporte, Financeiro), defina horários de funcionamento e vincule usuários e chatbots.",
    prerequisites: [
      "Usuários cadastrados (se quiser direcionar para atendentes específicos).",
    ],
    steps: [
      "Passo 1: No menu lateral, vá em Atendimento → Filas & Chatbot.",
      "Passo 2: Clique em + Adicionar fila.",
      "Passo 3: Informe o Nome da fila (ex.: Comercial), escolha a Cor identificadora e preencha a Ordem/Saudação se usar menu tradicional.",
      "Passo 4: Na aba de Horários (quando habilitada por fila), configure início/fim por dia da semana e mensagem fora do expediente.",
      "Passo 5 (Opcional): Vincule opções de Chatbot/Submenus ou Fluxo/Integração caso essa fila utilize autoatendimento próprio.",
      "Passo 6: Salve a fila e depois vá em Usuários (Configurações/Usuários) para marcar quais atendentes enxergam essa fila.",
      "Passo 7: Vincule a fila na sua Conexão WhatsApp e/ou nas ações Transferir chamado do Agente IA / nó Filas do FlowBuilder.",
    ],
    parameters: [
      {
        name: "Saudação da fila",
        desc: "Texto enviado quando o cliente entra na fila (usado em menus de fila; se a conexão estiver com Agente IA direto, o agente responde primeiro).",
      },
      {
        name: "Permissão do usuário na fila",
        desc: "Atendentes comuns só veem tickets das filas em que estão vinculados em Usuários.",
      },
    ],
    tip: "Crie sempre pelo menos as filas que o Agente IA vai usar para transferir (ex.: Comercial e Suporte) antes de configurar a ação Transferir chamado.",
  },

  {
    id: "atendimentos-tickets-resolvidos",
    category: "tickets",
    quickLabel: "Usar Atendimentos e Excluir Resolvidos",
    title: "11. Como operar Atendimentos, Respostas Rápidas e Excluir da aba Resolvidos",
    summary:
      "Gerencie conversas nas abas Atendimento, Aguardando, Grupos e Resolvidos (incluindo exclusão do banco).",
    steps: [
      "Passo 1 — Abrir conversas: vá em Atendimento → Painel. Use as abas Atendimento (em aberto com você/IA), Aguardando (na fila), Grupos e Resolvidos (encerrados).",
      "Passo 2 — Iniciar conversa nova (+): clique no ícone + na barra de busca, selecione o contato e a conexão WhatsApp desejada.",
      "Passo 3 — Assumir ou Transferir: clique em Aceitar para responder manualmente (pausa a IA no ticket) ou use os ícones do cabeçalho do chat para Transferir de fila/atendente, Devolver à fila ou Encerrar.",
      "Passo 4 — Respostas Rápidas e Notas Internas: no campo de mensagem, digite / para puxar atalhos cadastrados em Atendimento → Respostas Rápidas, ou ative nota interna para comentários visíveis só para a equipe.",
      "Passo 5 — Excluir 1 ticket resolvido do banco: vá na aba Resolvidos, passe o mouse no card do ticket e clique no ícone de lixeira (Excluir ticket do banco) → confirme.",
      "Passo 6 — Excluir todos os resolvidos do banco: na aba Resolvidos, clique no botão Excluir todos na barra superior e confirme para limpar tickets antigos/de teste.",
    ],
    parameters: [
      {
        name: "Por que a IA parou em um ticket",
        desc: "Se alguém clicou em Aceitar, se a IA transferiu para humano ou se o contato tem 'Desativar bot', a IA fica pausada naquele ticket. Finalize o ticket para iniciar um atendimento novo.",
      },
    ],
    tip: "Para limpar vários testes antigos de uma vez, filtre se precisar na aba Resolvidos e use Excluir todos.",
  },

  {
    id: "campanhas-disparos",
    category: "campaigns_crm",
    quickLabel: "Criar Campanhas e Listas",
    title: "12. Como configurar Campanhas em Massa e Listas de Contatos",
    summary:
      "Monte listas de contatos, configure intervalos seguros de envio e dispare campanhas pelo WhatsApp.",
    prerequisites: [
      "Conexão WhatsApp conectada.",
      "Planilha/CSV de contatos ou contatos já cadastrados.",
    ],
    steps: [
      "Passo 1 — Criar Lista de Contatos: vá em Campanhas → Listas de Contatos → + Nova lista, dê um nome e importe seu arquivo CSV/planilha (colunas nome e número com DDI+DDD) ou adicione contatos.",
      "Passo 2 — Ajustar intervalos de segurança: vá em Campanhas → Configurações e defina os intervalos entre disparos e quantidade máxima por bloco para reduzir risco de bloqueio.",
      "Passo 3 (Se usar API Oficial Meta): confira em Campanhas → Templates Meta se seus modelos aprovados estão sincronizados.",
      "Passo 4 — Criar a Campanha: vá em Campanhas → Campanhas → + Nova campanha.",
      "Passo 5: Preencha Nome, escolha a Lista de Contatos, selecione a Conexão WhatsApp, defina Data/Hora de agendamento e escreva as mensagens (use variações para textos mais naturais e anexe mídia se quiser).",
      "Passo 6: Salve e acompanhe o status e os envios no relatório da campanha.",
    ],
    parameters: [
      {
        name: "Mensagens em variações",
        desc: "Cadastrar múltiplas variações de texto faz o sistema alternar entre elas nos envios, evitando mensagens idênticas em sequência.",
      },
      {
        name: "Intervalo entre disparos",
        desc: "Respeite pausas conservadoras em conexões WhatsApp Web para manter a saúde do chip.",
      },
    ],
    tip: "Sempre faça um teste enviando primeiro para uma lista pequena com seus próprios números antes de disparar para a base inteira.",
  },

  {
    id: "crm-kanban-leads-atividades",
    category: "campaigns_crm",
    quickLabel: "Usar Leads, Kanban e Atividades",
    title: "13. Como usar Contatos, Tags, Kanban, Leads e Vendas, Atividades e Projetos",
    summary:
      "Organize seu funil comercial, etiquetas, tarefas internas e projetos integrados aos atendimentos.",
    steps: [
      "Passo 1 — Tags (Etiquetas): em Atendimento → Tags, crie etiquetas coloridas (ex.: Lead Quente, PJZap, SGH) para classificar contatos e tickets.",
      "Passo 2 — Kanban de Atendimentos: ative etiquetas de funil para visualizar e arrastar tickets entre colunas em Atendimento → Kanban.",
      "Passo 3 — Leads e Vendas: no menu Leads e Vendas, acompanhe oportunidades criadas manualmente ou pela ação Criar Lead do Agente IA, movendo entre etapas do funil comercial.",
      "Passo 4 — Atividades e Projetos: use Atividades para tarefas com prazo/responsável e Projetos para acompanhar entregas/implantações por cliente.",
      "Passo 5 — Contatos e Importação: em Contatos, edite dados, carteiras de vendedores e importe bases em lote.",
    ],
    tip: "Peça para o Agente IA aplicar a ação Criar Lead quando o cliente informar qual sistema tem interesse, assim o vendedor já recebe tudo organizado em Leads e Vendas.",
  },

  {
    id: "configuracoes-usuarios-api",
    category: "admin",
    quickLabel: "Usuários, Horários e API/MCP",
    title: "14. Como configurar Usuários, Horário de Atendimento, Configurações e API & MCP",
    summary:
      "Gerencie equipe, expediente da empresa, preferências globais e chaves de API/MCP.",
    steps: [
      "Passo 1 — Usuários e Permissões: em Configurações (aba Usuários) ou Usuários, cadastre atendentes, escolha perfil (Admin/Usuário), senha e marque quais Filas e Conexões cada pessoa acessa.",
      "Passo 2 — Horário de Expediente: em Configurações → Horários, defina início e fim de cada dia da semana e o comportamento fora do horário (empresa ou por fila).",
      "Passo 3 — Configurações Gerais: ajuste opções como Tipo de avaliação (NPS), LGPD, aceitar chamada/grupos e carteira de clientes.",
      "Passo 4 — API & MCP (Integrações externas): no menu Mais → API & MCP (ou Integrações), gere sua API Key com escopos específicos para conectar sistemas externos, n8n, Zapier ou clientes MCP.",
    ],
    tip: "Nunca compartilhe chaves de API em grupos públicos; se precisar trocar, revogue a antiga e gere uma nova.",
  },

  {
    id: "solucao-problemas",
    category: "setup",
    quickLabel: "Resolver problemas comuns",
    title: "15. Solução de Problemas — Quando algo não funciona",
    summary:
      "Diagnóstico rápido passo a passo para os casos mais comuns no dia a dia.",
    steps: [
      "Problema: Agente IA parou de responder no WhatsApp → Confira: (1) se você não enviou do próprio número conectado; (2) se o ticket antigo já foi assumido/transferido para humano (finalize e teste em ticket novo); (3) se a conexão em Integrações está Conectado e com o Agente vinculado; (4) se a API Key da IA tem saldo e está Ativa.",
      "Problema: IA não consulta nem grava no Google Calendar → Confira na aba Ações do agente se Consultar agenda e Agendamento estão adicionadas e com a chave azul LIGADA, se o Calendário está conectado/Ativo e se clicou em Salvar no agente.",
      "Problema: Fluxo do FlowBuilder não dispara → Confira se o fluxo está conectado a partir do bloco Início, salvo e vinculado em Campanhas de Fluxo, Fluxos Padrão ou na Conexão (sem um Agente IA sobrescrevendo na conexão).",
      "Problema: Conexão WhatsApp travada em Pendente → Clique em Cancelar no card da conexão e tente conectar novamente sem apagar o cadastro.",
      "Problema: Não consigo enviar mensagem no Novo Atendimento → Verifique se o contato tem DDD válido (DDI 55 + DDD + número) e se a conexão escolhida está Conectado.",
    ],
    tip: "Em qualquer página do sistema, você também pode clicar em '?' (Ajuda desta página) para ver o resumo rápido específico daquela tela.",
  },
];
