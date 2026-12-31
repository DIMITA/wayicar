import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

/** `pnpm openapi` : contrat de l'API, comparé aux écrans de l'administration par leurs tests. */
async function main(target: string) {
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  const { paths, components } = SwaggerModule.createDocument(app, new DocumentBuilder().build());
  writeFileSync(target, `${JSON.stringify({ paths, components }, null, 1)}\n`);
  await app.close();
}

void main(process.argv[2]);
