export type DocsVersion = {
  id: string;
  label: string;
  /** Absolute origin+base path for this version, e.g. "" for latest or "/v4". */
  pathPrefix: string;
  /** The package line this docs version documents. */
  packageLine: string;
  /** Whether this version is the current/latest docs. */
  latest?: boolean;
  /** Show in the version switcher. Keep false until the archive is deployed. */
  available?: boolean;
};

/**
 * Docs version registry.
 *
 * `latest` is the live docs app on main. Archived versions are separate frozen
 * builds served under their `pathPrefix` (Option A in plans/versioned-docs-plan.md).
 * The switcher renders only when more than one version is available, so adding a
 * newly deployed archive is a one-line `available: true` flip here (in the
 * archive snapshot and in latest).
 */
export const DOCS_VERSIONS: DocsVersion[] = [
  {
    id: "latest",
    label: "latest",
    pathPrefix: "",
    packageLine: "v4.x",
    latest: true,
    available: true,
  },
  {
    id: "v1",
    label: "v1",
    pathPrefix: "/v1",
    // Update this when the snapshot is cut to the actual archived package line.
    packageLine: "v4.x",
    latest: false,
    // Flip to true only when the /v1/ archived build is deployed and routable.
    available: false,
  },
];

export const DEFAULT_DOCS_VERSION_ID = "latest";

export function getAvailableDocsVersions(versions: readonly DocsVersion[] = DOCS_VERSIONS) {
  return versions.filter((version) => version.available !== false);
}

export function getDocsVersionById(id: string, versions: readonly DocsVersion[] = DOCS_VERSIONS) {
  return versions.find((version) => version.id === id);
}

export function getCurrentDocsVersion(
  currentVersionId: string = DEFAULT_DOCS_VERSION_ID,
  versions: readonly DocsVersion[] = DOCS_VERSIONS,
): DocsVersion {
  const found = getDocsVersionById(currentVersionId, versions) ?? versions[0];
  if (!found) {
    return {
      id: DEFAULT_DOCS_VERSION_ID,
      label: "latest",
      pathPrefix: "",
      packageLine: "current",
      latest: true,
      available: true,
    };
  }
  return found;
}

function normalizePath(path: string) {
  if (!path) return "/";
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  if (withSlash.length > 1 && withSlash.endsWith("/")) return withSlash.slice(0, -1);
  return withSlash;
}

export function stripDocsVersionPrefix(
  path: string,
  versions: readonly DocsVersion[] = DOCS_VERSIONS,
) {
  const normalized = normalizePath(path);
  const version = [...versions]
    .filter((candidate) => candidate.pathPrefix)
    .sort((a, b) => b.pathPrefix.length - a.pathPrefix.length)
    .find(
      (candidate) =>
        normalized === candidate.pathPrefix || normalized.startsWith(`${candidate.pathPrefix}/`),
    );

  if (!version) return normalized;
  const rest = normalized.slice(version.pathPrefix.length);
  return rest || "/";
}

export function getDocsVersionFromPath(
  path: string,
  versions: readonly DocsVersion[] = DOCS_VERSIONS,
) {
  const normalized = normalizePath(path);

  return [...versions]
    .filter((candidate) => candidate.pathPrefix)
    .sort((a, b) => b.pathPrefix.length - a.pathPrefix.length)
    .find(
      (candidate) =>
        normalized === candidate.pathPrefix || normalized.startsWith(`${candidate.pathPrefix}/`),
    );
}

export function resolveDocsVersionPath(
  path: string,
  targetVersion: DocsVersion,
  versions: readonly DocsVersion[] = DOCS_VERSIONS,
) {
  const basePath = stripDocsVersionPrefix(path, versions);
  if (!targetVersion.pathPrefix) return basePath;
  return basePath === "/" ? targetVersion.pathPrefix : `${targetVersion.pathPrefix}${basePath}`;
}

export function isArchivedDocsVersion(version: DocsVersion | undefined) {
  return !!version && !version.latest;
}
