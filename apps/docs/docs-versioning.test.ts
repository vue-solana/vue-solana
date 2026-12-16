// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  DOCS_VERSIONS,
  getAvailableDocsVersions,
  getCurrentDocsVersion,
  getDocsVersionFromPath,
  isArchivedDocsVersion,
  resolveDocsVersionPath,
  stripDocsVersionPrefix,
} from "./app/utils/docsVersions";

const versions = [
  {
    id: "latest",
    label: "latest",
    pathPrefix: "",
    packageLine: "v5.x",
    latest: true,
    available: true,
  },
  { id: "v1", label: "v1", pathPrefix: "/v1", packageLine: "v4.x", latest: false, available: true },
] as const;

describe("docsVersions", () => {
  it("keeps latest as the only available version by default", () => {
    expect(getAvailableDocsVersions(DOCS_VERSIONS).map((v) => v.id)).toEqual(["latest"]);
    expect(getCurrentDocsVersion("latest", DOCS_VERSIONS).id).toBe("latest");
  });

  it("detects archived versions from path prefix", () => {
    expect(getDocsVersionFromPath("/getting-started", versions)?.id).toBeUndefined();
    expect(getDocsVersionFromPath("/v1/getting-started", versions)?.id).toBe("v1");
    expect(getDocsVersionFromPath("/v1/de/getting-started", versions)?.id).toBe("v1");
    expect(stripDocsVersionPrefix("/v1/de/getting-started", versions)).toBe("/de/getting-started");
  });

  it("maps equivalent pages across versions", () => {
    expect(resolveDocsVersionPath("/de/guides/wallets", versions[1], versions)).toBe(
      "/v1/de/guides/wallets",
    );
    expect(resolveDocsVersionPath("/v1/de/guides/wallets", versions[0], versions)).toBe(
      "/de/guides/wallets",
    );
    expect(resolveDocsVersionPath("/v1", versions[0], versions)).toBe("/");
  });

  it("marks only non-latest versions as archived", () => {
    expect(isArchivedDocsVersion(versions[0])).toBe(false);
    expect(isArchivedDocsVersion(versions[1])).toBe(true);
  });
});
