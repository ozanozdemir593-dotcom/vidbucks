/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);

// Use a locally installed Chrome/Chromium when Remotion cannot download its own (e.g. blocked network).
if (process.env.REMOTION_BROWSER_EXECUTABLE) {
  Config.setBrowserExecutable(process.env.REMOTION_BROWSER_EXECUTABLE);
}
// Sandboxed environments behind a TLS-inspecting proxy only: opt in with REMOTION_IGNORE_CERT_ERRORS=1.
if (process.env.REMOTION_IGNORE_CERT_ERRORS === "1") {
  Config.setChromiumIgnoreCertificateErrors(true);
}
