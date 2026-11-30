import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { RegistroEventosInterceptor } from './registro-eventos.interceptor.js';
import { RegistroRechazosFilter } from './registro-rechazos.filter.js';

@Module({
  providers: [
    { provide: APP_FILTER, useClass: RegistroRechazosFilter },
    { provide: APP_INTERCEPTOR, useClass: RegistroEventosInterceptor },
  ],
})
export class RegistroEventosModule {}
