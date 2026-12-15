// Auto-discovers content/concepts/<id>/ at build time (FR-1.4). No registry edits needed.
import { buildRegistry } from "./registry.ts";

const yamlFiles = import.meta.glob<string>("/content/concepts/*/concept.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});
const lessonFiles = import.meta.glob<string>("/content/concepts/*/lesson.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const concepts = buildRegistry(yamlFiles, lessonFiles);
