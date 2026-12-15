import path from "path"

/**
 * fs-extra copy filter for the shared fixtures. A test that builds inside the
 * fixture leaves `_site` and `_site.tmp` behind, and copying those while
 * another test file is mid-build races with the swap.
 */
export function skipGeneratedOutput(src: string) {
    return !/^_site(\.tmp)?$/.test(path.basename(src))
}
