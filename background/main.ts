import { connectHost } from "@openchamber/sdk";
import { runUnslopAction } from "../src/unslop-core.ts";

const host = connectHost();

host.onAction(async (item) => {
  await runUnslopAction(host, item);
});
