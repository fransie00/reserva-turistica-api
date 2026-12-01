import type { MailMessage } from '@nestjs/mail';
import type { ConfigService } from '@nestjs/config';
import { BrevoTransport } from './brevo.transport.js';
import { opcionesDeCorreo } from './recuperacion.mail.js';

const mensaje = {
  from: { name: 'Explora', address: 'envios@mail.com' },
  to: [{ address: 'ana@mail.com' }],
  subject: 'Asunto',
  html: '<p>Hola</p>',
  text: 'Hola',
  envelope: { to: ['ana@mail.com'] },
} as unknown as MailMessage;

const enviar = () =>
  new BrevoTransport('clave').send(mensaje, {
    signal: new AbortController().signal,
  } as never);

const config = (valores: Record<string, string>) =>
  ({ get: (k: string) => valores[k] }) as unknown as ConfigService;

describe('BrevoTransport', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('envía el mensaje por la API con la clave en la cabecera', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ messageId: 'm1' }, { status: 201 }));
    vi.stubGlobal('fetch', fetch);

    await expect(enviar()).resolves.toMatchObject({ providerMessageId: 'm1' });

    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.headers).toMatchObject({ 'api-key': 'clave' });
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { name: 'Explora', email: 'envios@mail.com' },
      to: [{ email: 'ana@mail.com' }],
      subject: 'Asunto',
      htmlContent: '<p>Hola</p>',
      textContent: 'Hola',
    });
  });

  it('falla si Brevo rechaza el envío', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ message: 'Key not found' }, { status: 401 }),
        ),
    );
    await expect(enviar()).rejects.toThrow();
  });

  it('se usa solo si están la clave y el remitente', () => {
    const completo = opcionesDeCorreo(
      config({ BREVO_API_KEY: 'clave', MAIL_FROM: 'envios@mail.com' }),
    );
    expect(completo.transport).toBeInstanceOf(BrevoTransport);
    expect(completo.from).toBe('Explora <envios@mail.com>');

    const sinRemitente = opcionesDeCorreo(config({ BREVO_API_KEY: 'clave' }));
    expect(sinRemitente.transport).not.toBeInstanceOf(BrevoTransport);
  });
});
