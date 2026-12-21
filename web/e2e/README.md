# Playwright Browser QA

This suite runs TapeRoom in a real local Chromium browser without depending on the IDE Browser integration. It builds the production app first and serves that build on `127.0.0.1:5181`, separate from the Vite development server and its optional local full-data endpoint. The browser test therefore uses the checked-in, license-bounded demo pack.

Install the Playwright Chromium browser once:

```powershell
npm run test:e2e:install
```

Build and run the browser checks from the repository root:

```powershell
npm run test:e2e
```

The preview server is started and stopped by Playwright. Port `5181` must be available; the suite deliberately does not attach to or terminate an existing server. Screenshots, traces, and the HTML report are written under the Git-ignored `.runtime/playwright/` directory.

The responsive screenshot pass covers `1920×1080`, `1440×900`, `1366×768`, `1280×800`, `768×1024`, `390×844`, and `360×800`, plus a proportion-preserving `300×200` squint-test image. Interaction coverage checks the pause control, keyboard seeking and synchronized replay clock, Fearless series progression, a manual champion lock, and return to the Break Brief. Console, uncaught page, and same-origin request errors fail the run.

This is local automated QA only. It does not count as external-user validation or mark the independent two-person cold test (`X03`) complete.