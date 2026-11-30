import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
  applyDecorators,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EmpresaAprobadaGuard } from '../empresas/guards/empresa-aprobada.guard.js';
import {
  MAX_BYTES_IMAGEN,
  MAX_IMAGENES,
  type ArchivoSubido,
} from './almacen-imagenes.service.js';
import { FiltroCatalogoDto } from './dto/filtro-catalogo.dto.js';
import {
  ActualizarLugarDto,
  GuardarLugarDto,
} from './dto/guardar-lugar.dto.js';
import type { LugarDetalleDto, LugarDto } from './dto/lugar-response.dto.js';
import { LugaresService } from './lugares.service.js';
import { Evento } from '../seguridad/evento.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';

/** Gestión: solo cuentas `empresa` aprobadas por un administrador. */
const SoloEmpresaAprobada = () =>
  applyDecorators(
    UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard),
    Roles('empresa'),
  );

/** Catálogo: solo cuentas `cliente` con sesión iniciada. */
const SoloCliente = () =>
  applyDecorators(UseGuards(JwtAuthGuard, RolesGuard), Roles('cliente'));

// Los guards corren antes que multer: sin permiso no se procesa ningún archivo.
const Imagenes = () =>
  UseInterceptors(
    FilesInterceptor('imagenes', MAX_IMAGENES, {
      limits: { fileSize: MAX_BYTES_IMAGEN, fields: 20 },
    }),
  );

@Controller('lugares')
export class LugaresController {
  constructor(private readonly lugares: LugaresService) {}

  @Get()
  @SoloCliente()
  listar(@Query() filtro: FiltroCatalogoDto): Promise<LugarDetalleDto[]> {
    return this.lugares.listarPublicos(filtro);
  }

  // --- Rutas estáticas antes de ':id' ---

  @Get('tipos')
  @SoloCliente()
  tipos(): Promise<string[]> {
    return this.lugares.listarTipos();
  }

  @Get('mios')
  @SoloEmpresaAprobada()
  listarMios(@CurrentUser('id') usuarioId: number): Promise<LugarDto[]> {
    return this.lugares.listarMios(usuarioId);
  }

  @Get('mios/:id')
  @SoloEmpresaAprobada()
  obtenerMio(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
  ): Promise<LugarDto> {
    return this.lugares.obtenerMio(usuarioId, id);
  }

  @Get(':id')
  @SoloCliente()
  detalle(@Param('id', IdPipe) id: number): Promise<LugarDetalleDto> {
    return this.lugares.obtenerPublico(id);
  }

  @Post()
  @SoloEmpresaAprobada()
  @Imagenes()
  crear(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: GuardarLugarDto,
    @UploadedFiles() imagenes: ArchivoSubido[] = [],
  ): Promise<LugarDto> {
    return this.lugares.crear(usuarioId, dto, imagenes);
  }

  @Put(':id')
  @SoloEmpresaAprobada()
  @Imagenes()
  actualizar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: ActualizarLugarDto,
    @UploadedFiles() imagenes: ArchivoSubido[] = [],
  ): Promise<LugarDto> {
    return this.lugares.actualizar(usuarioId, id, dto, imagenes);
  }

  @Delete(':id')
  @Evento('lugar_dado_de_baja')
  @HttpCode(204)
  @SoloEmpresaAprobada()
  eliminar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
  ): Promise<void> {
    return this.lugares.eliminar(usuarioId, id);
  }
}
