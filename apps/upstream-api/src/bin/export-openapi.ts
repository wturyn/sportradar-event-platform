import { writeFile } from "node:fs/promises";
import { buildOpenApiDocument, serializeOpenApiDocument } from "../openapi-document.js";

const target = new URL("../../openapi.json", import.meta.url);

await writeFile(target, serializeOpenApiDocument(await buildOpenApiDocument()));
console.log(`OpenAPI document written to ${target.pathname}`);
