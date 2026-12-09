import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Container, Link, Paper, Typography } from "@material-ui/core";

const PrivacyPolicy = () => {
  return (
    <Box
      minHeight="100vh"
      bgcolor="#f8fafc"
      py={5}
      px={2}
      style={{ color: "#1e293b" }}
    >
      <Container maxWidth="md">
        <Paper
          elevation={0}
          style={{
            padding: "36px 32px",
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            backgroundColor: "#ffffff"
          }}
        >
          <Typography variant="h4" component="h1" gutterBottom style={{ fontWeight: 700, color: "#0f172a" }}>
            Política de Privacidade — PjZap
          </Typography>
          <Typography variant="body2" style={{ color: "#64748b", marginBottom: 24 }}>
            Última atualização: 08 de dezembro de 2026 • Controlador: PajoTecnologia (PjZap) — https://zap.pajotech.com.br
          </Typography>

          <Typography paragraph>
            Esta Política de Privacidade descreve como o <strong>PjZap</strong> coleta, utiliza, armazena e protege as informações dos usuários e organizações que utilizam nossa plataforma de atendimento, CRM e automação em{" "}
            <strong>https://zap.pajotech.com.br</strong>.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            1. Dados coletados
          </Typography>
          <ul>
            <li>
              <Typography variant="body1" component="span">
                <strong>Dados de conta e autenticação:</strong> nome, endereço de e-mail, foto de perfil (quando fornecida via Login com Google) e informações da organização vinculada.
              </Typography>
            </li>
            <li>
              <Typography variant="body1" component="span">
                <strong>Dados operacionais do CRM:</strong> contatos, mensagens de atendimento, tags, agendamentos e configurações criadas pela sua empresa dentro da plataforma.
              </Typography>
            </li>
            <li>
              <Typography variant="body1" component="span">
                <strong>Dados de integrações Google (OAuth 2.0):</strong> quando você conecta voluntariamente sua conta Google (como Google Calendário, Google Drive ou Google Planilhas), acessamos apenas as informações estritamente autorizadas pelos escopos concedidos, como eventos da agenda principal e dados básicos do perfil (nome e e-mail).
              </Typography>
            </li>
          </ul>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            2. Uso dos dados e Política de Dados de Usuário das APIs do Google
          </Typography>
          <Typography paragraph>
            O uso e a transferência pelo <strong>PjZap</strong> de informações recebidas das APIs do Google obedecem integralmente à{" "}
            <Link
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google API Services User Data Policy
            </Link>
            , incluindo os requisitos de <strong>Uso Limitado (Limited Use)</strong>:
          </Typography>
          <ul>
            <li>
              <Typography variant="body1" component="span">
                Os dados do Google Calendário são utilizados exclusivamente para consultar disponibilidade de horários, exibir eventos no painel da organização e sincronizar agendamentos criados ou atualizados no CRM pelo usuário ou por seus assistentes configurados.
              </Typography>
            </li>
            <li>
              <Typography variant="body1" component="span">
                Não vendemos, alugamos ou compartilhamos dados obtidos via APIs do Google com terceiros para fins comerciais, publicitários ou de marketing.
              </Typography>
            </li>
            <li>
              <Typography variant="body1" component="span">
                Não utilizamos dados recebidos do Google Workspace/Calendar para treinar modelos generalizados de inteligência artificial ou aprendizado de máquina de terceiros.
              </Typography>
            </li>
          </ul>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            3. Armazenamento e segurança
          </Typography>
          <Typography paragraph>
            As credenciais OAuth (tokens de acesso e atualização) são armazenadas de forma criptografada no servidor e vinculadas isoladamente à organização (empresa) que autorizou a conexão em ambiente multi-tenant. Adotamos HTTPS (TLS), controle de acesso por autenticação e boas práticas de segurança da informação.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            4. Retenção, revogação e exclusão de dados
          </Typography>
          <Typography paragraph>
            Você pode desconectar sua conta Google a qualquer momento diretamente na tela de{" "}
            <strong>Conexões</strong> do PjZap ou revogar o acesso nas configurações de segurança da sua Conta Google (
            <Link
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noopener noreferrer"
            >
              myaccount.google.com/permissions
            </Link>
            ). Mediante desconexão ou solicitação formal, os tokens associados são removidos.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            5. Direitos do titular (LGPD) e contato
          </Typography>
          <Typography paragraph>
            Em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode solicitar confirmação, acesso, correção ou exclusão dos seus dados pessoais a qualquer momento pelo e-mail:{" "}
            <Link href="mailto:pajotecnologia@gmail.com">pajotecnologia@gmail.com</Link>.
          </Typography>

          <Box mt={4} pt={2} borderTop="1px solid #e2e8f0" display="flex" style={{ gap: 20 }}>
            <Link component={RouterLink} to="/termos">
              Termos de Serviço
            </Link>
            <Link component={RouterLink} to="/login">
              Voltar para o PjZap
            </Link>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
};

export default PrivacyPolicy;
