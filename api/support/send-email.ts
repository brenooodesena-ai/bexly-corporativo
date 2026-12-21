import type { Request, Response } from 'express';

const OFFICIAL_SUPPORT_EMAIL = 'suporte@bexly.com.br';

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { userName, userEmail, planLabel, subject, message, conversationContext } = req.body || {};

  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Por favor, escreva sua dúvida ou descrição do problema.' });
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.SUPPORT_FROM_EMAIL || 'Bexly Suporte <onboarding@resend.dev>';

  const formattedBody = [
    `Nova solicitação enviada pelo Suporte IA Bexly`,
    `-------------------------------------------`,
    `Cliente: ${userName || 'Usuário Bexly'}`,
    `E-mail do cliente: ${userEmail || 'Não informado'}`,
    `Plano atual: ${planLabel || 'Não identificado'}`,
    `Assunto: ${subject || 'Dúvida / Suporte no Sistema Bexly'}`,
    ``,
    `Mensagem personalizada do cliente:`,
    `${String(message).trim()}`,
    conversationContext ? `\nContexto da conversa:\n${String(conversationContext).trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (resendApiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [OFFICIAL_SUPPORT_EMAIL],
          reply_to: userEmail || undefined,
          subject: `[Suporte Bexly] ${subject || 'Dúvida / Suporte do Cliente'}`,
          text: formattedBody,
        }),
      });

      if (response.ok) {
        return res.status(200).json({
          success: true,
          deliveredViaApi: true,
          recipient: OFFICIAL_SUPPORT_EMAIL,
        });
      }
    } catch (err) {
      console.warn('[Support Send Email] Erro ao enviar via Resend:', err);
    }
  }

  return res.status(200).json({
    success: true,
    deliveredViaApi: false,
    recipient: OFFICIAL_SUPPORT_EMAIL,
    formattedBody,
  });
}
