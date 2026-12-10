import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, webkit } from 'playwright';

import { AUTOMATIC_COMPONENT_STATE_SCENARIOS } from '../src/visual-qa/harnessCatalog';
import { VISUAL_QA_PROBE } from './visual-qa-audit.mjs';
import {
  hostedWitnessesForParent,
  observeHostedWitnesses,
  type HostedObservation,
} from './visual-qa-hosted-witness';
import {
  captureSource,
  installOfflineRoutes,
  mapWithConcurrency,
  probeIsolatedScenario,
} from './visual-qa-harness-smoke';
import {
  assertDesktopEnvironment,
  desktopEnvironmentBlockers,
  monitorTrustedInput,
  readDesktopMetrics,
  type DesktopMetrics,
  type MatrixEnvironment,
} from './visual-qa-matrix-environment';

type Obligation = {
  id: string;
  componentId: string;
  kind: 'direct' | 'hosted';
  hostScenarioIds?: string[];
};

type MatrixPlan = {
  schemaVersion: number;
  frontendCommit: string;
  planSha256: string;
  environments: MatrixEnvironment[];
  obligations: Obligation[];
  shardSize: number;
};

const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
const root = fileURLToPath(new URL('../', import.meta.url));

async function main() {
  const [planPath, environmentId, shardArgument, outputPath] = process.argv.slice(2);
  const fullPreflight = environmentId === '--preflight';
  if (!planPath || (!fullPreflight && (!environmentId || !/^\d+$/.test(shardArgument ?? '') || !outputPath))) {
    throw new Error('Usage: node --import tsx scripts/visual-qa-run-matrix-shard.ts <plan.json> [--preflight | <environment-id> <shard-index> <evidence-directory>]');
  }
  const { planSha256, ...plan } = JSON.parse(await readFile(planPath, 'utf8')) as MatrixPlan;
  if (plan.schemaVersion !== 1 || planSha256 !== sha256(JSON.stringify(plan))) {
    throw new Error('Invalid Visual QA plan schema or digest.');
  }
  if (fullPreflight) {
    const hosted = plan.obligations.filter(({ kind }) => kind === 'hosted');
    const unresolvedHosted = hosted.filter((obligation) => !obligation.hostScenarioIds?.some((id) => (
      hostedWitnessesForParent(id).some((witness) => witness.obligationId === obligation.id)
    )));
    const unsupported = plan.environments.map(desktopEnvironmentBlockers).filter((missing) => missing.length > 0);
    const report = {
      planSha256,
      requiredEnvironments: plan.environments.length,
      desktopEnvironments: plan.environments.length - unsupported.length,
      nativeDriverEnvironments: unsupported.length,
      nativeDriverAxes: [...new Set(unsupported.flat())],
      hostedObligations: hosted.length,
      unmappedHostedObligations: unresolvedHosted.length,
      ready: unsupported.length === 0 && unresolvedHosted.length === 0,
    };
    console.log(JSON.stringify(report, null, 2));
    if (!report.ready) process.exitCode = 1;
    return;
  }
  const environment = plan.environments.find(({ id }) => id === environmentId);
  if (!environment || !/^[\w.=\-]+$/.test(environmentId)) throw new Error('Unknown or invalid environment ID.');
  const shardIndex = Number(shardArgument);
  if (!Number.isSafeInteger(plan.shardSize) || plan.shardSize < 1 || !Number.isSafeInteger(shardIndex)
    || shardIndex >= Math.ceil(plan.obligations.length / plan.shardSize)) {
    throw new Error('Shard index is outside the plan.');
  }
  const source = await captureSource(root);
  if (!source.trackedWorktreeClean || source.commit !== plan.frontendCommit) {
    throw new Error('Run the matrix from a clean Frontend checkout pinned by the plan.');
  }
  const baseUrl = new URL(process.env.VISUAL_QA_HARNESS_BASE_URL ?? 'http://127.0.0.1:5182');
  if (!['http:', 'https:'].includes(baseUrl.protocol) || !['127.0.0.1', '[::1]', 'localhost'].includes(baseUrl.hostname)) {
    throw new Error('Visual QA matrix requires a loopback harness URL.');
  }
  const evidenceDirectory = resolve(outputPath);
  const shardKey = `${environmentId}.${shardIndex}`;
  const obligations = plan.obligations.slice(shardIndex * plan.shardSize, (shardIndex + 1) * plan.shardSize);
  const screenshotDirectory = resolve(evidenceDirectory, 'screenshots', shardKey);
  await mkdir(screenshotDirectory, { recursive: true });
  const envelope = {
    schemaVersion: 1,
    frontendCommit: source.commit,
    planSha256,
    environmentId,
    shardIndex,
    environment,
  };
  const reportPath = resolve(evidenceDirectory, `${shardKey}.json`);
  const blockers = desktopEnvironmentBlockers(environment);
  if (blockers.length) {
    await writeFile(reportPath, JSON.stringify({ ...envelope, blockers, results: [] }) + '\n');
    throw new Error(`Native runner required for ${blockers.join(', ')}. See ${reportPath}`);
  }

  const scenarios = new Map(AUTOMATIC_COMPONENT_STATE_SCENARIOS.map((scenario) => [scenario.id, scenario]));
  const browserType = { chromium, webkit }[environment.browser];
  if (!browserType) throw new Error('Browser is outside the supported catalog.');
  const browser = await browserType.launch({ headless: true });
  try {
    const results = await mapWithConcurrency(obligations, 2, async (obligation) => {
      const parentScenarioId = obligation.kind === 'direct' ? obligation.id : obligation.hostScenarioIds?.find(
        (id) => hostedWitnessesForParent(id).some((witness) => witness.obligationId === obligation.id),
      );
      const scenario = parentScenarioId ? scenarios.get(parentScenarioId) : undefined;
      if (!scenario) {
        return { obligationId: obligation.id, status: 'fail', error: 'Missing executable scenario or child witness.' };
      }
      const witnesses = obligation.kind === 'hosted'
        ? hostedWitnessesForParent(scenario.id).filter((witness) => witness.obligationId === obligation.id)
        : [];
      // Hosted and direct obligations can use the same parent but each owns its capture.
      const captureDirectory = resolve(screenshotDirectory, sha256(obligation.id));
      await mkdir(captureDirectory, { recursive: true });
      const context = await browser.newContext({
        viewport: { width: environment.viewport.width, height: environment.viewport.height },
        deviceScaleFactor: 1,
        colorScheme: environment.colorScheme,
        reducedMotion: environment.motionPreference,
        serviceWorkers: 'block',
      });
      try {
        await installOfflineRoutes(context, baseUrl.origin);
        const observed: {
          environmentObservation?: Omit<MatrixEnvironment, 'viewport'> & {
            status: 'pass';
            viewport: Omit<MatrixEnvironment['viewport'], 'id'>;
            driver: 'playwright-desktop-defaults';
            metrics: DesktopMetrics;
          };
          hostedObservation?: HostedObservation;
          findings?: Record<string, number>;
        } = {};
        const result = await probeIsolatedScenario({
          context,
          baseUrl: baseUrl.origin,
          scenario,
          timeoutMs: 60_000,
          screenshotDir: captureDirectory,
          captureHeightMode: 'mobile',
          preserveViewport: true,
          preparePage: async (page) => {
            await page.evaluate(monitorTrustedInput);
            if (!scenario.interactionPlan) {
              if (environment.inputMode === 'keyboard') await page.keyboard.press('Shift');
              else await page.mouse.move(2, 2);
            }
          },
          beforeCapture: async (page) => {
            const metrics = await page.evaluate(readDesktopMetrics);
            assertDesktopEnvironment(environment, browserType.name(), metrics);
            observed.environmentObservation = {
              ...environment,
              status: 'pass',
              viewport: { width: metrics.width, height: metrics.height, orientation: metrics.orientation },
              driver: 'playwright-desktop-defaults',
              metrics,
            };
            if (witnesses.length) {
              [observed.hostedObservation] = await page.evaluate(observeHostedWitnesses, {
                parentScenarioId: scenario.id, witnesses,
              });
            }
            const inspection = await page.evaluate(VISUAL_QA_PROBE);
            observed.findings = Object.fromEntries(Object.entries(inspection)
              .filter(([key]) => key !== 'diagnostics')
              .map(([key, value]) => [key, Array.isArray(value) ? value.length : Number(value != null)]));
          },
        });
        const screenshotPath = result.screenshot ? resolve(result.screenshot) : null;
        const screenshotFile = screenshotPath ? relative(evidenceDirectory, screenshotPath) : null;
        if (screenshotFile && (isAbsolute(screenshotFile) || screenshotFile.startsWith('..'))) {
          throw new Error('Screenshot path is outside the evidence directory.');
        }
        const screenshot = screenshotPath && screenshotFile ? {
          file: screenshotFile,
          sha256: sha256(await readFile(screenshotPath)),
        } : undefined;
        const { environmentObservation, hostedObservation, findings } = observed;
        const ok = result.status === 'pass' && environmentObservation && screenshot && findings
          && Object.values(findings).every((count) => count === 0)
          && (obligation.kind === 'direct' || hostedObservation?.status === 'pass');
        return {
          obligationId: obligation.id,
          status: ok ? 'pass' : 'fail',
          error: result.error,
          screenshot,
          environmentObservation,
          findings,
          ...(obligation.kind === 'hosted' ? { parentScenarioId, hostedObservation } : {}),
        };
      } finally {
        await context.close();
      }
    });
    const report = {
      ...envelope,
      browserVersion: browser.version(),
      source,
      results,
    };
    await writeFile(reportPath, JSON.stringify(report) + '\n');
    console.log(`[visual-qa:matrix] ${results.filter(({ status }) => status === 'pass').length}/${results.length} · ${reportPath}`);
    if (results.some(({ status }) => status !== 'pass')) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(`[visual-qa:matrix] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
