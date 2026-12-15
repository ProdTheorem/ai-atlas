// Auto-discovers content/concepts/<id>/ at build time (FR-1.4). No registry edits needed.
import { buildRegistry, folderOf } from "./registry.ts";
import type { Scene } from "./scene.ts";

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

// Optional content/concepts/<id>/scene.ts, keyed by concept id.
const sceneFiles = import.meta.glob<Scene>("/content/concepts/*/scene.ts", { import: "default", eager: true });
export const scenes = new Map(Object.entries(sceneFiles).map(([path, scene]) => [folderOf(path)!, scene]));
