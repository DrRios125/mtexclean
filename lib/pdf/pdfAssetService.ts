import "client-only";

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

async function assetExists(path: string) {
  if (!path) {
    return null;
  }

  if (isAbsoluteUrl(path)) {
    return path;
  }

  const normalized = normalizeAssetPath(path);
  const absoluteUrl = `${window.location.origin}${normalized}`;

  try {
    const response = await fetch(absoluteUrl, {
      method: "GET",
      cache: "no-store",
    });

    return response.ok ? absoluteUrl : null;
  } catch {
    return null;
  }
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

export const pdfAssetService = {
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
