import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { normalizar } from '../common/utils/texto.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CambiarVerificacionDto } from './dto/cambiar-verificacion.dto.js';
import type {
  EmpresaAdminDto,
  EmpresaPrivadaDto,
  EmpresaPublicaDto,
} from './dto/empresa-response.dto.js';
import type { GuardarEmpresaDto } from './dto/guardar-empresa.dto.js';

const PRISMA_UNIQUE_VIOLATION = 'P2002';
const LIMITE_LISTADO = 100;

interface EmpresaDb {
  id: number;
  rut: string;
  nombre_comercial: string;
  descripcion: string | null;
  categoria: string;
  direccion: string | null;
  ciudad: string;
  verificada: boolean;
}

const aPublica = (e: EmpresaDb): EmpresaPublicaDto => ({
  id: e.id,
  nombre_comercial: e.nombre_comercial,
  descripcion: e.descripcion,
  categoria: e.categoria,
  direccion: e.direccion,
  ciudad: e.ciudad,
});

const aPrivada = (e: EmpresaDb): EmpresaPrivadaDto => ({
  ...aPublica(e),
  rut: e.rut,
  verificada: e.verificada,
});

@Injectable()
export class EmpresasService {
  constructor(private readonly prisma: PrismaService) {}

  /** Catálogo público: solo empresas verificadas cuya cuenta sigue activa. */
  async listarVerificadas(buscar?: string): Promise<EmpresaPublicaDto[]> {
    const clave = normalizar(buscar ?? '');
    const empresas = await this.prisma.empresa.findMany({
      where: { verificada: true, usuario: { activo: true } },
      orderBy: { nombre_comercial: 'asc' },
      // Al buscar se compara sin tildes aquí, así que el límite va después.
      take: clave ? undefined : LIMITE_LISTADO,
    });
    return empresas
      .filter((e) => !clave || normalizar(e.nombre_comercial).includes(clave))
      .slice(0, LIMITE_LISTADO)
      .map(aPublica);
  }

  async obtenerVerificada(id: number): Promise<EmpresaPublicaDto> {
    const empresa = await this.prisma.empresa.findFirst({
      where: { id, verificada: true, usuario: { activo: true } },
    });
    if (!empresa) throw new NotFoundException('Empresa no encontrada');
    return aPublica(empresa);
  }

  async obtenerMiEmpresa(usuarioId: number): Promise<EmpresaPrivadaDto> {
    const empresa = await this.prisma.empresa.findUnique({
      where: { usuario_id: usuarioId },
    });
    if (!empresa)
      throw new NotFoundException('Aún no has creado el perfil de tu empresa');
    return aPrivada(empresa);
  }

  /**
   * Crea el perfil o lo actualiza. Nunca modifica `verificada`: eso solo lo hace un admin.
   * Una vez aprobada la empresa, su RUT y su nombre quedan fijos: es lo que el admin revisó.
   */
  async guardarMiEmpresa(
    usuarioId: number,
    dto: GuardarEmpresaDto,
  ): Promise<EmpresaPrivadaDto> {
    const actual = await this.prisma.empresa.findUnique({
      where: { usuario_id: usuarioId },
    });
    if (actual?.verificada && actual.rut !== dto.rut) {
      throw new ConflictException(
        'No puedes cambiar el RUT de una empresa ya aprobada',
      );
    }
    if (
      actual?.verificada &&
      actual.nombre_comercial !== dto.nombre_comercial
    ) {
      throw new ConflictException(
        'No puedes cambiar el nombre de una empresa ya aprobada',
      );
    }
    const { telefono, ...datos } = dto;
    const guardar = () =>
      this.prisma.empresa.upsert({
        where: { usuario_id: usuarioId },
        create: { usuario_id: usuarioId, ...datos },
        update: datos,
      });
    try {
      if (telefono === undefined) return aPrivada(await guardar());
      // El teléfono vive en la cuenta: se guarda junto con la empresa o nada.
      const [empresa] = await this.prisma.$transaction([
        guardar(),
        this.prisma.usuario.update({
          where: { id: usuarioId },
          data: { telefono },
        }),
      ]);
      return aPrivada(empresa);
    } catch (error) {
      if (this.esViolacionUnica(error)) {
        throw new ConflictException('Ya existe una empresa con ese RUT');
      }
      throw error;
    }
  }

  async listarTodas(): Promise<EmpresaAdminDto[]> {
    const empresas = await this.prisma.empresa.findMany({
      include: {
        usuario: {
          select: {
            id: true,
            nombre_completo: true,
            email: true,
            activo: true,
          },
        },
      },
      orderBy: [{ verificada: 'asc' }, { creado_en: 'desc' }],
    });
    return empresas.map((e) => ({ ...aPrivada(e), usuario: e.usuario }));
  }

  async cambiarVerificacion(
    id: number,
    dto: CambiarVerificacionDto,
  ): Promise<EmpresaPrivadaDto> {
    const resultado = await this.prisma.empresa.updateManyAndReturn({
      where: { id },
      data: { verificada: dto.verificada },
    });
    if (resultado.length === 0)
      throw new NotFoundException('Empresa no encontrada');
    return aPrivada(resultado[0]);
  }

  private esViolacionUnica(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: unknown }).code === PRISMA_UNIQUE_VIOLATION
    );
  }
}
