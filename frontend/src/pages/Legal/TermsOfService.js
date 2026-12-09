import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Container, Link, Paper, Typography } from "@material-ui/core";

const TermsOfService = () => {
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
            Termos de Serviço — PjZap
          </Typography>
          <Typography variant="body2" style={{ color: "#64748b", marginBottom: 24 }}>
            Última atualização: 08 de dezembro de 2026 • Plataforma: PjZap (PajoTecnologia) — https://zap.pajotech.com.br
          </Typography>

          <Typography paragraph>
            Ao acessar ou utilizar a plataforma <strong>PjZap</strong> (<strong>https://zap.pajotech.com.br</strong>), você concorda com estes Termos de Serviço.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            1. Objeto
          </Typography>
          <Typography paragraph>
            O PjZap é uma plataforma SaaS multiempresa para gestão de atendimento omnichannel, CRM, agendamentos, automações e integrações com serviços de terceiros (incluindo Google Calendário e APIs oficiais de mensageria).
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            2. Cadastro e responsabilidade da conta
          </Typography>
          <ul>
            <li>
              <Typography variant="body1" component="span">
                O usuário é responsável pela veracidade dos dados cadastrados e pela guarda de suas credenciais de acesso.
              </Typography>
            </li>
            <li>
              <Typography variant="body1" component="span">
                Cada organização administradora responde pelos usuários vinculados à sua conta, pelos fluxos de atendimento configurados e pela observância às leis aplicáveis (incluindo LGPD e políticas dos canais conectados).
              </Typography>
            </li>
          </ul>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            3. Integrações de terceiros (Google)
          </Typography>
          <Typography paragraph>
            As integrações com o Google (como Login com Google e Google Calendário) são opcionais e ativadas mediante autorização explícita via OAuth 2.0. O usuário pode revogar as permissões a qualquer momento pelo painel do PjZap ou diretamente nas configurações de sua conta Google.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            4. Uso aceitável
          </Typography>
          <Typography paragraph>
            É proibido utilizar a plataforma para envio de spam, práticas ilícitas, violação de direitos de terceiros ou tentativas de comprometer a segurança e a disponibilidade do serviço.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            5. Disponibilidade e suporte
          </Typography>
          <Typography paragraph>
            Empregamos esforços contínuos para manter o serviço disponível e seguro, podendo realizar manutenções programadas ou atualizações técnicas sempre que necessário.
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            6. Privacidade
          </Typography>
          <Typography paragraph>
            O tratamento de dados pessoais realizado pelo PjZap é regido pela nossa{" "}
            <Link component={RouterLink} to="/privacidade">
              Política de Privacidade
            </Link>
            .
          </Typography>

          <Typography variant="h6" gutterBottom style={{ marginTop: 24, fontWeight: 600 }}>
            7. Contato
          </Typography>
          <Typography paragraph>
            Dúvidas sobre estes Termos de Serviço podem ser enviadas para{" "}
            <Link href="mailto:pajotecnologia@gmail.com">pajotecnologia@gmail.com</Link>.
          </Typography>

          <Box mt={4} pt={2} borderTop="1px solid #e2e8f0" display="flex" style={{ gap: 20 }}>
            <Link component={RouterLink} to="/privacidade">
              Política de Privacidade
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

export default TermsOfService;
