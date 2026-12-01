import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  InMemoryMailTransport,
  type MailModuleOptions,
  SmtpTransport,
} from '@nestjs/mail';
import { BrevoTransport } from './brevo.transport.js';

/**
 * Con BREVO_API_KEY y MAIL_FROM se envía por Brevo; si no, por SMTP de Google.
 * Sin credenciales la API arranca igual, pero no envía nada.
 */
export function opcionesDeCorreo(config: ConfigService): MailModuleOptions {
  const apiKey = config.get<string>('BREVO_API_KEY');
  const remitente = config.get<string>('MAIL_FROM');
  if (apiKey && remitente) {
    return {
      transport: new BrevoTransport(apiKey),
      from: `Explora <${remitente}>`,
    };
  }

  const user = config.get<string>('SMTP_USER');
  // Google muestra la contraseña de aplicación en grupos separados por espacios.
  const pass = config.get<string>('SMTP_PASS')?.replace(/\s/g, '');

  if (!user || !pass) {
    new Logger('Correo').warn(
      'Faltan BREVO_API_KEY y MAIL_FROM, o SMTP_USER y SMTP_PASS: no se enviarán correos.',
    );
    return {
      transport: new InMemoryMailTransport(),
      from: 'sin-correo@localhost',
    };
  }

  return {
    transport: new SmtpTransport({
      host: config.get<string>('SMTP_HOST') || 'smtp.gmail.com',
      port: Number(config.get<string>('SMTP_PORT') || 465),
      auth: { user, pass },
    }),
    from: `Explora <${user}>`,
  };
}
