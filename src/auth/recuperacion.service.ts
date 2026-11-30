import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { html, Mailer } from '@nestjs/mail';
import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';

const MINUTOS_VIGENCIA = 30;
/** Máximo de correos por cuenta en una hora, y espera mínima entre dos. */
const MAXIMO_POR_HORA = 5;
const ESPERA_MS = 60_000;

const hashDe = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const ENLACE_INVALIDO = 'El enlace no es válido o ya venció. Pide uno nuevo.';

/** "francisco@mail.com" -> "fra***@mail.com": permite reconocer la cuenta sin mostrarla entera. */
const ocultar = (email: string): string => {
  const [nombre, dominio] = email.split('@');
  return `${nombre.slice(0, nombre.length > 4 ? 3 : 1)}***@${dominio}`;
};

@Injectable()
export class RecuperacionService {
  private readonly logger = new Logger(RecuperacionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  /** No informa si el correo existe: quien llama responde siempre lo mismo. */
  async solicitar(email: string): Promise<void> {
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    if (!usuario || !usuario.activo) return;

    const recientes = await this.prisma.tokenRecuperacion.findMany({
      where: {
        usuario_id: usuario.id,
        creado_en: { gt: new Date(Date.now() - 3_600_000) },
      },
      select: { creado_en: true },
    });
    if (
      recientes.length >= MAXIMO_POR_HORA ||
      recientes.some((t) => Date.now() - t.creado_en.getTime() < ESPERA_MS)
    ) {
      return;
    }

    const token = randomBytes(32).toString('base64url');
    await this.prisma.tokenRecuperacion.create({
      data: {
        usuario_id: usuario.id,
        token_hash: hashDe(token),
        expira_en: new Date(Date.now() + MINUTOS_VIGENCIA * 60_000),
      },
    });

    const base = this.config.get<string>('WEB_URL') || 'http://localhost:3001';
    const enlace = new URL(`/restablecer?token=${token}`, base).href;

    // Sin await: la respuesta no tarda más cuando la cuenta existe.
    void this.mailer
      .send({
        to: usuario.email,
        subject: 'Recupera tu contraseña de Explora',
        text: `Hola ${usuario.nombre_completo}:\n\nPara crear una contraseña nueva abre este enlace (vence en ${MINUTOS_VIGENCIA} minutos):\n${enlace}\n\nSi no lo pediste, ignora este correo.`,
        html: html`<p>Hola ${usuario.nombre_completo}:</p>
          <p><a href="${enlace}">Crear una contraseña nueva</a></p>
          <p>
            El enlace vence en ${MINUTOS_VIGENCIA} minutos y sirve una sola vez.
          </p>
          <p>Si no lo pediste, ignora este correo.</p>`,
      })
      .catch((error: unknown) => {
        this.logger.error(
          `No se pudo enviar el correo de recuperación: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  }

  /** De qué cuenta es un enlace vigente. Solo consulta: no lo gasta. */
  async cuentaDelEnlace(token: string): Promise<string> {
    const encontrado = await this.prisma.tokenRecuperacion.findUnique({
      where: { token_hash: hashDe(token) },
      include: { usuario: true },
    });
    if (
      !encontrado?.usuario.activo ||
      encontrado.usado_en ||
      encontrado.expira_en <= new Date()
    ) {
      throw new BadRequestException(ENLACE_INVALIDO);
    }
    return ocultar(encontrado.usuario.email);
  }

  async restablecer(token: string, password: string): Promise<void> {
    const password_hash = await bcrypt.hash(password, 10);
    const ahora = new Date();

    await this.prisma.$transaction(async (tx) => {
      const encontrado = await tx.tokenRecuperacion.findUnique({
        where: { token_hash: hashDe(token) },
        include: { usuario: true },
      });
      // updateMany condicionado: dos envíos simultáneos no pueden usar el mismo enlace.
      const usado = encontrado?.usuario.activo
        ? await tx.tokenRecuperacion.updateMany({
            where: {
              id: encontrado.id,
              usado_en: null,
              expira_en: { gt: ahora },
            },
            data: { usado_en: ahora },
          })
        : undefined;
      if (!encontrado || usado?.count !== 1) {
        throw new BadRequestException(ENLACE_INVALIDO);
      }

      await tx.usuario.update({
        where: { id: encontrado.usuario_id },
        data: { password_hash, password_cambiada_en: ahora },
      });
      // Los demás enlaces pendientes de la cuenta quedan anulados.
      await tx.tokenRecuperacion.updateMany({
        where: { usuario_id: encontrado.usuario_id, usado_en: null },
        data: { usado_en: ahora },
      });
    });
  }
}
