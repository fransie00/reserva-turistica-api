import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Cabeceras de seguridad (OWASP A6:2017). Debe llamarse justo después de crear la app,
 * antes de registrar archivos estáticos, para que también las lleven.
 */
export function activarCabecerasDeSeguridad(app: NestExpressApplication): void {
  app.useSecurityHeaders({
    // La API solo entrega JSON e imágenes: no necesita cargar nada.
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    xFrameOptions: { action: 'deny' },
    // HSTS solo tiene sentido cuando el despliegue tenga HTTPS.
    strictTransportSecurity: false,
  });
  app.use(
    (
      _req: unknown,
      res: { setHeader(nombre: string, valor: string): void },
      next: () => void,
    ) => {
      res.setHeader(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=()',
      );
      next();
    },
  );
}
