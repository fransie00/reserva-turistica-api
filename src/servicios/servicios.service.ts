import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { EstadoServicio } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GuardarServicioDto } from './dto/guardar-servicio.dto.js';
import type { ServicioDto } from './dto/servicio-response.dto.js';

const seleccion = {
  id: true,
  nombre: true,
  tipo: true,
  descripcion: true,
  duracion_minutos: true,
  precio: true,
  estado: true,
  lugar: { select: { id: true, nombre: true, activo: true } },
} as const;

/** Propiedad: el servicio pertenece a la empresa dueña de su lugar. */
const deUsuario = (usuarioId: number) => ({
  lugar: { empresa: { usuario_id: usuarioId } },
});

const datosDe = (dto: GuardarServicioDto) => ({
  lugar_id: dto.lugar_id,
  nombre: dto.nombre,
  tipo: dto.tipo,
  descripcion: dto.descripcion,
  duracion_minutos: dto.duracion_minutos,
  precio: dto.precio,
});

@Injectable()
export class ServiciosService {
  constructor(private readonly prisma: PrismaService) {}

  listarMios(usuarioId: number): Promise<ServicioDto[]> {
    return this.prisma.servicio.findMany({
      where: deUsuario(usuarioId),
      select: seleccion,
      orderBy: { creado_en: 'desc' },
    });
  }

  /** Un servicio de otra empresa responde 404, igual que uno inexistente. */
  async obtenerMio(usuarioId: number, id: number): Promise<ServicioDto> {
    const servicio = await this.prisma.servicio.findFirst({
      where: { id, ...deUsuario(usuarioId) },
      select: seleccion,
    });
    if (!servicio) throw new NotFoundException('Servicio no encontrado');
    return servicio;
  }

  async crear(
    usuarioId: number,
    dto: GuardarServicioDto,
  ): Promise<ServicioDto> {
    await this.exigirLugarPropio(usuarioId, dto.lugar_id);
    return this.prisma.servicio.create({
      data: datosDe(dto),
      select: seleccion,
    });
  }

  async actualizar(
    usuarioId: number,
    id: number,
    dto: GuardarServicioDto,
  ): Promise<ServicioDto> {
    await this.obtenerMio(usuarioId, id);
    await this.exigirLugarPropio(usuarioId, dto.lugar_id);
    return this.prisma.servicio.update({
      where: { id },
      data: datosDe(dto),
      select: seleccion,
    });
  }

  async cambiarEstado(
    usuarioId: number,
    id: number,
    estado: EstadoServicio,
  ): Promise<ServicioDto> {
    await this.obtenerMio(usuarioId, id);
    return this.prisma.servicio.update({
      where: { id },
      data: { estado },
      select: seleccion,
    });
  }

  /** Solo se puede asociar a un lugar vigente de la propia empresa. */
  private async exigirLugarPropio(
    usuarioId: number,
    lugarId: number,
  ): Promise<void> {
    const lugar = await this.prisma.lugarTuristico.findFirst({
      where: { id: lugarId, activo: true, empresa: { usuario_id: usuarioId } },
      select: { id: true },
    });
    if (!lugar)
      throw new BadRequestException(
        'Selecciona un lugar turístico de tu empresa',
      );
  }
}
