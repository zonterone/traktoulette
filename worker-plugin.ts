import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type { Plugin } from "vite";

const digest = (content: string | Uint8Array, form: "hex" | "base64") =>
  createHash("sha256").update(content).digest(form);

export const serviceWorker = (): Plugin => {
  let publicDir = "";
  return {
    name: "service-worker",
    apply: "build",
    configResolved: (config) => {
      publicDir = config.publicDir;
    },
    buildStart() {
      this.emitFile({ type: "chunk", id: "src/worker/sw.ts", fileName: "sw.js" });
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const worker = bundle["sw.js"];
        if (worker?.type !== "chunk") throw new Error("the build has no sw.js");
        if (worker.imports.length > 0) throw new Error("sw.js must not share code with the app");
        const index = bundle["index.html"];
        if (index?.type !== "asset") throw new Error("the build has no index.html");
        const built = Object.values(bundle)
          .filter((file) => file !== worker && file !== index && !file.fileName.endsWith(".woff"))
          .map((file) => ({ name: file.fileName, content: file.type === "chunk" ? file.code : file.source }));
        const copied = readdirSync(publicDir)
          // Not served by the host, so the worker would never finish installing.
          .filter((name) => !/^[._]/.test(name))
          .map((name) => ({ name, content: readFileSync(`${publicDir}/${name}`) }));
        const files = [...built, ...copied].map(({ name, content }) => ({
          path: `/${name}`,
          integrity: `sha256-${digest(content, "base64")}`,
        }));
        const source = index.source.toString();
        const build = digest(JSON.stringify({ source, files }) + worker.code, "hex").slice(0, 12);
        const page = source.replace("</head>", `  <meta name="version" content="${build}" />\n  </head>`);
        index.source = page;
        worker.code = `const SHELL=${JSON.stringify({ build, page, files })};${worker.code}`;
      },
    },
  };
};
