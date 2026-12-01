import {
  MailProviderError,
  MailTransport,
  type MailMessage,
  type MailTransportResult,
  type MailTransportSendOptions,
} from '@nestjs/mail';

const URL_API = 'https://api.brevo.com/v3/smtp/email';
const ESPERA_MS = 10_000;

/** Envío por la API HTTPS de Brevo, para servidores que bloquean SMTP (Render gratuito). */
export class BrevoTransport extends MailTransport {
  constructor(private readonly apiKey: string) {
    super();
  }

  async send(
    message: MailMessage,
    { signal }: MailTransportSendOptions,
  ): Promise<MailTransportResult> {
    const contacto = ({ name, address }: { name?: string; address: string }) =>
      name ? { name, email: address } : { email: address };

    const respuesta = await fetch(URL_API, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': this.apiKey,
      },
      body: JSON.stringify({
        sender: contacto(message.from),
        to: message.to.map(contacto),
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(ESPERA_MS)]),
      redirect: 'error',
    });
    const cuerpo = (await respuesta.json().catch(() => ({}))) as {
      messageId?: string;
      code?: string;
      message?: string;
    };

    if (!respuesta.ok) {
      throw new MailProviderError({
        provider: 'brevo',
        status: respuesta.status,
        providerCode: cuerpo.code,
        detail: cuerpo.message,
      });
    }
    return {
      accepted: message.envelope.to,
      providerMessageId: cuerpo.messageId,
    };
  }
}
