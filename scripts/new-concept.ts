// Usage: npm run new-concept <id>
import { scaffoldConcept } from "./scaffold.ts";

const id = process.argv[2];
if (!id) {
  console.error("Usage: npm run new-concept <id>");
  process.exit(1);
}
try {
  for (const path of scaffoldConcept(process.cwd(), id)) console.log(`created ${path}`);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
