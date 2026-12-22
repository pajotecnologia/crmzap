/** Conteúdo completo do Manual do Sistema exibido na página /helps (Ajuda / Manual). */

export const SYSTEM_MANUAL_INTRO =
  "Guia prático em linguagem simples com tudo o que você precisa habilitar, como funciona cada parâmetro e como configurar WhatsApp, Google Calendar, Agentes IA e Atendimentos.";

export const SYSTEM_MANUAL_SECTIONS = [
  {
    title: "1. Checklist: o que precisa estar habilitado para funcionar",
    body: "Antes de testar qualquer automação no WhatsApp, confira se estes 5 pontos estão ativos:",
    bullets: [
      "Conexão WhatsApp: Menu → Integrações → WhatsApp Web (ou API Oficial) com status Conectado e Agente IA vinculado na conexão",
      "Provedor de IA: Menu → Integrações → Open IA / Claude / Gemini / Grok com API Key válida, chave Ativa e saldo na conta",
      "Agente IA: Menu → Agente IA → Modelo selecionado na aba Integração, Regras Gerais preenchidas e botão Salvar clicado",
      "Ações Inteligentes: dentro do Agente IA → aba Ações, adicione e ligue (switch azul) Consultar agenda, Agendamento, Transferir chamado e/ou Criar Lead",
      "Google Calendar: Menu → Calendário conectado e Ativo, com permissões de leitura e criação de eventos aceitas",
    ],
    tip: "Sempre teste no WhatsApp usando OUTRO número enviando mensagem para o número conectado (não do próprio WhatsApp conectado).",
  },
  {
    title: "2. Conexões WhatsApp e botão Cancelar (Pendente)",
    bullets: [
      "WhatsApp Web: Integrações → WhatsApp Web → Administrar → + Criar conexão → leia o QR Code em Dispositivos conectados no celular",
      "Conexão travada em Pendente/Abrindo: clique em Cancelar no card da conexão para interromper sem precisar apagar nem reconfigurar fila ou agente",
      "Novo atendimento (+): na tela de Atendimentos, o sistema normaliza números brasileiros automaticamente e valida antes do envio",
    ],
  },
  {
    title: "3. Google Calendar: cores, edição, exclusão e sincronização",
    bullets: [
      "Agendas separadas por cores: ligue Exibir eventos Google no painel lateral do Calendário para ver e filtrar cada subagenda na sua cor original",
      "Editar e excluir: clique em qualquer evento para abrir Detalhes do Evento e editar título, data, hora, descrição ou excluir direto no CRM e no Google",
      "Sem prefixo automático e sem duplicidade: o título salvo vai limpo (sem 'Reunião:' automático) e Sincronizar agora evita eventos duplicados",
    ],
  },
  {
    title: "4. Agentes IA — todos os parâmetros explicados (até ~30.000 tokens)",
    body: "O editor aceita até 120.000 caracteres (~30.000 tokens) somando Regras Gerais + Roteiro.",
    bullets: [
      "Aba Integração: define Nome do agente, Modelo (GPT, Claude, Gemini ou Grok) e Responder em grupos (deixe desligado para atendimento individual)",
      "Regras Gerais (Identidade): Nome, Função, Objetivo principal, Tom, Idioma, Estilo de escrita e Emojis nas respostas",
      "Delay de Resposta (s): pausa humanizada simulando digitação antes de enviar ao cliente (ex.: 2 a 4s)",
      "Fluxo obrigatório: ligado prioriza seguir a ordem do Roteiro; desligado conversa de forma livre",
      "Permitir interrupção: ligado permite responder uma dúvida fora de hora (preço, suporte) e depois retomar o roteiro",
      "Fallback inteligente / Tempo máx. resposta / Máx. tentativas: garante resposta alternativa caso a camada principal falhe ou demore",
      "IA pode improvisar / IA pode transferir humano: controla adaptação de fala e encaminhamento automático para fila/atendente",
      "FAQ ativo / Base ativa: habilita consulta automática às abas FAQ e Base de Conhecimento",
      "Aba Roteiro: separe etapas com --- ou # ETAPA 1; linha vazia cria nova bolha no WhatsApp; /comando vai em linha isolada após EXEMPLO / RESPOSTA",
    ],
  },
  {
    title: "5. Como fazer a IA checar o Google Calendar e agendar automaticamente",
    body: "Depois de salvar o agente uma vez, abra a aba Ações dentro do Agente IA:",
    bullets: [
      "Adicione e ligue (1) Consultar agenda: lê CRM + todas as agendas do Google Calendar para responder horários livres/ocupados",
      "Adicione e ligue (2) Agendamento: verifica conflito e grava a reunião/demonstração no CRM e na agenda principal (primary) do Google Calendar",
      "Configure os 4 parâmetros nas duas ações: Responsável, mesma Duração da reunião (30min–2h), Início do expediente (ex.: 08:00 ou 09:00) e Fim do expediente (17:00)",
      "Nas Regras Gerais, informe dias e horário exatos (ex.: segunda a sexta-feira, das 08h30 às 17h00)",
      "No Roteiro, coloque /consultaragenda na etapa em que pede dia/turno e /agendamento na etapa em que o cliente confirma dia e horário",
    ],
    tip: "Ao testar alteração de roteiro ou ações, finalize o ticket antigo antes de mandar nova mensagem.",
  },
  {
    title: "6. Diferença entre Agendar Reunião vs Reserva de Produto",
    bullets: [
      "Consultar agenda: apenas lê horários disponíveis/ocupados no CRM + Google Calendar (não cria evento)",
      "Agendamento: grava reunião, demonstração ou visita no CRM + Google Calendar",
      "Reserva / venda de produto do catálogo: use a aba Inventário + ações Consultar produtos, Consultar estoque e Registrar intenção de compra",
      "Criar atividade: anota tarefa interna no CRM para a equipe sem criar evento de cliente no Google Calendar",
      "Transferir chamado: move o ticket para fila/atendente humano e desliga a IA naquele ticket",
    ],
  },
  {
    title: "7. Atendimentos (Tickets) e Excluir da aba Resolvidos",
    bullets: [
      "Por que a IA para em um ticket: quando um humano clica em Aceitar, quando a IA executa Transferir chamado, ou quando a mensagem vem do próprio número conectado (fromMe)",
      "Para a IA voltar a atender o contato do zero: finalize o ticket e inicie um novo atendimento por outro número",
      "Excluir 1 ticket resolvido do banco: na aba Resolvidos, clique no ícone de lixeira (Excluir ticket do banco) no card do ticket",
      "Excluir todos os resolvidos do banco: na aba Resolvidos, clique no botão Excluir todos na barra superior e confirme",
    ],
  },
];
