import "server-only";

import { access, readFile } from "node:fs/promises";
import path from "node:path";

import type { ProposalPdfAssets } from "@/lib/pdf/pdfTypes";

const assetCache = new Map<string, Promise<string | null>>();

function isAbsoluteUrl(value: string) {
  return /^(?:https?:|data:|blob:)/i.test(value);
}

function normalizeAssetPath(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (isAbsoluteUrl(trimmed)) {
    return trimmed;
  }

  return trimmed.startsWith("/") ? trimmed : `/${trimmed.replace(/^\/+/, "")}`;
}

function toMimeType(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
}

async function resolveLocalAsset(pathValue: string) {
  const relativePath = pathValue.replace(/^\/+/, "");
  const filePath = path.join(process.cwd(), "public", relativePath);

  try {
    await access(filePath);
    const buffer = await readFile(filePath);
    return `data:${toMimeType(filePath)};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

async function assetExists(pathValue: string) {
  if (!pathValue) {
    return null;
  }

  if (isAbsoluteUrl(pathValue)) {
    return pathValue;
  }

  const normalized = normalizeAssetPath(pathValue);
  return resolveLocalAsset(normalized);
}

async function findFirstAvailable(candidates: Array<string | null | undefined>) {
  const normalizedCandidates = candidates
    .map((candidate) => (candidate ? normalizeAssetPath(candidate) : ""))
    .filter(Boolean);

  for (const candidate of normalizedCandidates) {
    if (!assetCache.has(candidate)) {
      assetCache.set(candidate, assetExists(candidate));
    }

    const resolved = await assetCache.get(candidate);

    if (resolved) {
      return resolved;
    }
  }

  return null;
}

export const serverPdfAssetService = {
  async resolveAssets(logoRef = ""): Promise<ProposalPdfAssets> {
    const [logoUrl, markUrl, coverImageUrl, introImageUrl, sectionImageUrl] =
      await Promise.all([
        findFirstAvailable([logoRef, "/branding/logo.png"]),
        findFirstAvailable(["/branding/mtx-mark.svg"]),
        findFirstAvailable([
          "/proposal-package/cover.webp",
          "/proposal-package/cover.jpg",
          "/proposal-package/cover.jpeg",
          "/proposal-package/cover.png",
          "/proposal-package/hero.jpg",
        ]),
        findFirstAvailable([
          "/proposal-package/intro.webp",
          "/proposal-package/intro.jpg",
          "/proposal-package/intro.jpeg",
          "/proposal-package/intro.png",
        ]),
        findFirstAvailable([
          "/proposal-package/section.webp",
          "/proposal-package/section.jpg",
          "/proposal-package/section.jpeg",
          "/proposal-package/section.png",
        ]),
      ]);

    return {
      logoUrl,
      markUrl,
      coverImageUrl,
      introImageUrl,
      sectionImageUrl,
    };
  },
};
