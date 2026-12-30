import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

export async function writeTestTaxonomy(destination) {
  const tags = {
    fundamentos: { label: "Fundamentos", description: "Conceitos básicos." },
    confiabilidade: { label: "Confiabilidade", description: "Como verificar os resultados." },
    resiliencia: { label: "Resiliência", description: "Recuperação após falhas." }
  };
  await writeFile(path.join(destination, "generation/taxonomy/tags.json"),
    JSON.stringify({ version: 1, tags, optionalMetadata: {} }));
}

export async function copyTestCover(destination) {
  const articles = path.join(root, "articles");
  const source = (await readdir(articles, { withFileTypes: true }))
    .find(entry => entry.isDirectory() && existsSync(path.join(articles, entry.name, "cover.jpg")));
  if (!source) throw new Error("A fixture needs an existing article cover");
  await copyFile(path.join(articles, source.name, "cover.jpg"), path.join(destination, "cover.jpg"));
}

// The bootstrap and UI fixtures always start with exactly one removable example.
export async function seedTestExample(destination) {
  const article = path.join(destination, "articles/introducao-ao-editorial");
  await mkdir(article, { recursive: true });
  await writeTestTaxonomy(destination);
  await copyTestCover(article);
  await copyFile(path.join(root, "scripts/fixtures/markdown-article/adoption.md"), path.join(article, "article.md"));
}
