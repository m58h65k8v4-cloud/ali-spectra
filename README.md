# ALI SPECTRA – V1 analysis fix 2

This package updates the Cloudflare Worker only. Keep the existing `logo.png` in the repository root; it is not included in this ZIP and must not be deleted or replaced.

## Install
1. Replace the repository-root `worker.js` with this package's `worker.js`.
2. Keep `index.html`, `wrangler.jsonc`, `.assetsignore`, and `logo.png` as they are unless you intentionally need to update them.
3. Deploy the Worker through the existing Cloudflare GitHub build.
4. Open `/api/health` and confirm it returns `ok: true`.
5. Upload a test image and run analysis. The Worker first uses Moondream's `query` task. If it returns no answer, it retries using the supported `caption` task. A blank result is still treated as failure, never as success.

## Notes
- This is a troubleshooting fallback, not proof that the live model call has succeeded. Verify with an actual uploaded test image after deployment.
- No denoising, identity recognition, weight estimation, or persistent image storage is added.
- Original uploaded file is not modified.
