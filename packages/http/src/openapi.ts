import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { AppInstance } from "./types.js";

export const DOCS_PATH = "/docs";

export type OpenApiInfo = {
  readonly title: string;
  readonly version: string;
  readonly description: string;
  readonly tags: readonly { readonly name: string; readonly description: string }[];
};

export const registerOpenApi = (app: AppInstance, info: OpenApiInfo): void => {
  void app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: { title: info.title, version: info.version, description: info.description },
      tags: info.tags.map((tag) => ({ ...tag })),
    },
  });
  void app.register(swaggerUi, { routePrefix: DOCS_PATH });
};

export const openApiDocumentOf = (app: AppInstance): unknown => app.swagger();
