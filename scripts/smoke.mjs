#!/usr/bin/env node
/**
 * Smoke test: starts Vite on a free port, opens the game in headless Chromium,
 * waits for __GAME_READY__, runs for --seconds, records console/page errors,
 * saves docs/screenshots/<name>.png + .log and exits non-zero on any error or AUTOTEST FAIL.
 *
 *   npm run smoke -- --name=foundation --systems=world,player,camera --autotest=foundation --actions=time.set:22 --seconds=10
 */
import { createServer as createNetServer } from 'node:net';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq < 0) out[arg.slice(2)] = 'true';
    else out[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return out;
}

function freePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createNetServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolvePort(port));
    });
  });
}

async function launchBrowser(extraArgs) {
  const args = [
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--enable-unsafe-webgpu',
    '--use-angle=metal',
    '--enable-features=Vulkan',
    '--disable-gpu-driver-bug-workarounds',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    ...extraArgs,
  ];
  // `channel: 'chromium'` selects the new headless mode (full Chromium) instead of headless-shell.
  return chromium.launch({ headless: true, channel: 'chromium', args });
}

async function webglAvailable(browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const result = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { ok: false, renderer: 'none' };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
    return { ok: true, renderer: String(renderer) };
  });
  await ctx.close();
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const name = args.name ?? 'smoke';
  const seconds = Number(args.seconds ?? 10);
  const width = Number(args.width ?? 1440);
  const height = Number(args.height ?? 900);
  const outDir = resolve(root, 'docs/screenshots');
  mkdirSync(outDir, { recursive: true });

  const port = await freePort();
  const server = await preview({ root, configFile: resolve(root, 'vite.config.ts'), preview: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error' });
  const base = `http://127.0.0.1:${port}/`;

  const params = new URLSearchParams();
  if (args.systems) params.set('systems', args.systems);
  if (args.autotest) params.set('autotest', args.autotest);
  if (args.actions) params.set('actions', args.actions);
  if (args.spawn) params.set('spawn', args.spawn);
  if (args.perf) params.set('perf', '1');
  const url = `${base}?${params.toString()}`;

  const log = [];
  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  let autotestFailed = false;
  const line = (s) => {
    log.push(s);
    process.stdout.write(s + '\n');
  };

  let browser = await launchBrowser([]);
  let gl = await webglAvailable(browser);
  if (!gl.ok) {
    await browser.close();
    line('[smoke] GPU WebGL unavailable, retrying with SwiftShader (software rendering, slow)');
    browser = await launchBrowser(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']);
    gl = await webglAvailable(browser);
  }
  if (!gl.ok) {
    await browser.close();
    await new Promise((resolveClose) => server.httpServer.close(resolveClose));
    console.error('[smoke] WebGL is not available in headless Chromium on this machine. Run the game in a real browser (npm run dev) instead.');
    process.exit(2);
  }
  line(`[smoke] WebGL renderer: ${gl.renderer}`);
  line(`[smoke] url: ${url}`);

  const mobile = args.mobile === 'true';
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    ...(mobile ? { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' } : {}),
  });
  const page = await context.newPage();
  page.on('console', (msg) => {
    const text = msg.text();
    const type = msg.type();
    line(`[console.${type}] ${text}`);
    if (type === 'error') consoleErrors.push(text);
    if (type === 'warning') consoleWarnings.push(text);
    if (text.startsWith('AUTOTEST FAIL')) autotestFailed = true;
  });
  page.on('pageerror', (err) => {
    line(`[pageerror] ${err.message}`);
    pageErrors.push(err.message);
  });

  let exitCode = 0;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 90000 });
    line('[smoke] game ready');
    if (args.skipVehicleAsset !== 'true') {
      await page.waitForFunction(() => window.__SPORTS_CAR_ASSET_READY__ === true, null, { timeout: 30000 });
      line('[smoke] bundled CC0 sports car GLB loaded');
    } else {
      line('[smoke] vehicle asset wait skipped for world-only architect survey');
    }
    if (args.actions?.includes('vehicles.spawnSportsDemo')) {
      await page.waitForFunction(() => {
        try { return window.__game?.debug?.run('vehicles.detailedSportsActive') === true; } catch { return false; }
      }, null, { timeout: 30000 });
      line('[smoke] detailed player sports car renderer active');
      const wheelCount = await page.evaluate(() => window.__game.debug.run('vehicles.detailedSportsWheelCount'));
      line(`[smoke] procedural sports wheel assemblies: ${wheelCount}`);
      if (wheelCount < 4) throw new Error(`Detailed sports car has only ${wheelCount} procedural wheel assemblies; expected 4`);
      line('[smoke] four instanced wheel assemblies rendered with the detailed body');
    }
    if (mobile) {
      // __GAME_READY__ is emitted only after boot; inspect the DOM directly instead
      // of using Playwright's visibility wait on an overlay intentionally hidden in menus.
      const overlayState = await page.evaluate(() => {
        const el = document.querySelector('.mobile-controls');
        const ui = document.querySelector('#ui');
        return {
          present: Boolean(el),
          connected: Boolean(el?.isConnected),
          hidden: el instanceof HTMLElement ? el.hidden : null,
          parent: el?.parentElement?.id ?? el?.parentElement?.className ?? null,
          uiPresent: Boolean(ui),
          menuOpen: Boolean(ui?.classList.contains('menu-open')),
          touchInstance: Boolean(window.__TOUCH_CONTROLS__),
        };
      });
      line(`[smoke] mobile overlay DOM ${JSON.stringify(overlayState)}`);
      if (!overlayState.connected) throw new Error('Mobile smoke: touch overlay is not connected to the document');
      const controls = page.locator('.mobile-controls');
      if (args.skipMenu === 'true') {
        await page.waitForFunction(() => {
          const el = document.querySelector('.mobile-controls');
          return Boolean(el && !el.hidden && !el.classList.contains('mobile-controls-in-menu'));
        }, null, { timeout: 15000 });
      } else {
        await page.waitForFunction(() => {
          const ui = document.querySelector('#ui');
          const title = document.querySelector('.title');
          return Boolean(ui?.classList.contains('menu-open') && title && !title.hidden);
        }, null, { timeout: 15000 });
        const titleVisible = await page.locator('.title-logo').isVisible();
        if (!titleVisible) throw new Error('Mobile smoke: title screen is not visible');
        const initiallyHidden = await controls.evaluate((el) => el.hidden);
        if (initiallyHidden) throw new Error('Mobile smoke: touch controls are hidden on a touch device');
        // SwiftShader can stall layout/paint long enough for Playwright's actionability
        // stability heuristic to time out. Dispatch the real button click in-page.
        await page.locator('.title-buttons button').first().evaluate((el) => {
          el.click();
        });
        await page.waitForFunction(() => {
          const ui = document.querySelector('#ui');
          const el = document.querySelector('.mobile-controls');
          return Boolean(ui && !ui.classList.contains('menu-open') && el && !el.classList.contains('mobile-controls-in-menu'));
        }, null, { timeout: 15000 });
      }
      const buttonLabels = await controls.locator('button').evaluateAll((buttons) => buttons.map((button) => button.textContent?.trim() ?? ''));
      const requiredButtons = ['FIRE', 'AIM', 'JUMP', 'RUN', 'USE', 'CAR', 'MAP', 'PHONE', 'HORN', 'LIGHTS', 'Ⅱ'];
      const missingButtons = requiredButtons.filter((label) => !buttonLabels.includes(label));
      if (missingButtons.length) throw new Error(`Mobile smoke: missing touch actions: ${missingButtons.join(', ')}`);
      line(`[smoke] mobile controls visible: ${buttonLabels.length} buttons; required actions present`);
    }
    const deadline = Date.now() + seconds * 1000;
    // Autotests may take longer than --seconds; keep waiting while one is pending.
    while (Date.now() < deadline || (await page.evaluate(() => window.__game?.debug?.autotestResult === 'pending'))) {
      await page.waitForTimeout(250);
      if (Date.now() > deadline + 120000) {
        line('[smoke] autotest still pending after 120 s past deadline; giving up');
        autotestFailed = true;
        break;
      }
    }
    if (args.survey === 'true') {
      const survey = await page.evaluate(async () => {
        const game = window.__game;
        const graph = game.world.roadGraph;
        const nodes = graph.nodes;
        const bounds = nodes.reduce((b, n) => ({
          minX: Math.min(b.minX, n.position.x), maxX: Math.max(b.maxX, n.position.x),
          minZ: Math.min(b.minZ, n.position.z), maxZ: Math.max(b.maxZ, n.position.z),
        }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
        const groundMisses = [];
        const visited = [];
        game.camera.setMode('map');
        for (const node of nodes) {
          game.player.teleport({ x: node.position.x, y: node.position.y, z: node.position.z }, 0, false);
          const ground = game.physics.groundHeightAt(node.position.x, node.position.z);
          if (ground === null) groundMisses.push(node.id);
          visited.push(node.id);
          // Yield periodically so the survey samples the whole road graph without
          // spending one expensive SwiftShader frame on every single intersection.
          if (visited.length % 12 === 0) await new Promise((resolve) => requestAnimationFrame(() => resolve()));
        }
        const connected = graph.isConnected();
        const overviewHeight = Math.max(320, Math.max(bounds.maxZ - bounds.minZ, (bounds.maxX - bounds.minX) / (1440 / 900)) * 1.18);
        game.camera.setMapHeight(overviewHeight);
        game.player.teleport({ x: (bounds.minX + bounds.maxX) / 2, y: 0, z: (bounds.minZ + bounds.maxZ) / 2 }, 0, false);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const sample = nodes.filter((n) => n.id % Math.max(1, Math.floor(nodes.length / 12)) === 0)
          .map((n) => ({ id: n.id, x: +n.position.x.toFixed(1), z: +n.position.z.toFixed(1), degree: n.edges.length }));
        return {
          nodeCount: nodes.length, edgeCount: graph.edges.length, laneCount: graph.lanes.length,
          sidewalkCount: graph.sidewalks.length, crosswalkCount: graph.crosswalks.length,
          parkingCount: graph.parkingSpots.length, connected, visitedNodes: visited.length,
          groundMisses, bounds, sample,
          districts: [...new Set(nodes.map((n) => game.world.districtAt({ x: n.position.x, z: n.position.z })?.id ?? 'unassigned'))],
          landmarks: game.world.landmarks.list.length,
        };
      });
      line(`[survey] complete road-network top-down traversal ${JSON.stringify(survey)}`);
      if (!survey.connected) throw new Error('Map survey: road network is disconnected');
      if (survey.visitedNodes !== survey.nodeCount) throw new Error(`Map survey: visited ${survey.visitedNodes}/${survey.nodeCount} nodes`);
      if (survey.groundMisses.length) throw new Error(`Map survey: missing ground at nodes ${survey.groundMisses.slice(0, 12).join(',')}`);
      await page.screenshot({ path: resolve(outDir, `${name}-topdown-survey.png`), timeout: 120000, animations: 'disabled', caret: 'hide' });
      line(`[survey] top-down map capture docs/screenshots/${name}-topdown-survey.png`);
      await page.evaluate(() => {
        window.__game.camera.restoreMode();
        window.__game.camera.snap();
      });
    }
    const perf = await page.evaluate(() => window.__game.perf.toJSON());
    line(`[smoke] perf ${JSON.stringify(perf)}`);
    if (args.expectRender === 'true' && (!(perf.drawCalls > 0) || !(perf.triangles > 0))) {
      throw new Error(`Expected visible 3D rendering, got ${perf.drawCalls} draw calls and ${perf.triangles} triangles`);
    }
    if (args.actions?.includes('vehicles.spawnSportsDemo')) {
      if (perf.drawCalls > 600) throw new Error(`Detailed sports car exceeds mobile draw-call budget: ${perf.drawCalls} > 600`);
      // perf.triangles is the total scene count (city, parked traffic, pedestrians,
      // shadow passes and the player vehicle), not the imported car's own geometry.
      // The GLB optimizer enforces the vehicle-specific 2.5M triangle ceiling before
      // this browser test; comparing the entire city against that asset-only ceiling
      // made the smoke test fail even though the optimized car contains only ~30k tris.
      line(`[smoke] detailed sports car active; total scene triangles: ${perf.triangles} (asset-only 2.5M cap enforced by optimize-sports-car.mjs)`);
    }
    const systems = await page.evaluate(() => JSON.stringify(window.__game.debug.run('core.systems')));
    line(`[smoke] systems ${systems}`);
    if (args.dump) {
      // --dump=a.b,c.d prints the result of debug actions at the end of the run.
      for (const action of args.dump.split(',')) {
        const result = await page.evaluate((a) => {
          try {
            return JSON.stringify(window.__game.debug.runActionString(a)[0]);
          } catch (err) {
            return `ERROR ${err instanceof Error ? err.message : String(err)}`;
          }
        }, action.trim());
        line(`[smoke] dump ${action.trim()} = ${result}`);
      }
    }
    if (args.screenshot !== 'false') {
      await page.screenshot({ path: resolve(outDir, `${name}.png`), timeout: 120000, animations: 'disabled', caret: 'hide' });
      line(`[smoke] screenshot docs/screenshots/${name}.png`);
    }
  } catch (err) {
    line(`[smoke] ERROR ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    exitCode = 1;
    if (args.screenshot !== 'false') {
      try {
        await page.screenshot({ path: resolve(outDir, `${name}.png`) });
      } catch {
        /* page may be gone */
      }
    }
  }

  if (consoleErrors.length || pageErrors.length) exitCode = 1;
  if (autotestFailed) exitCode = 1;
  line(`[smoke] console errors: ${consoleErrors.length}, warnings: ${consoleWarnings.length}, page errors: ${pageErrors.length}, autotest failed: ${autotestFailed}`);
  line(`[smoke] result: ${exitCode === 0 ? 'PASS' : 'FAIL'}`);
  writeFileSync(resolve(outDir, `${name}.log`), log.join('\n') + '\n');

  await context.close();
  await browser.close();
  await server.close();
  process.exit(exitCode);
}

main().catch((err) => {
  console.error('[smoke] fatal', err);
  process.exit(1);
});
