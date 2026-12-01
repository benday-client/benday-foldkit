// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

const LANDING_COPY = "a card reader for your own bluesky";
const BODY_COPY =
  "access to benday is by invitation while we polish it. use your own bluesky account to log in. nothing is written without your say so.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

test.describe("anonymous landing", () => {
  for (const colorScheme of ["dark", "light"] as const) {
    for (const viewport of [DESKTOP, MOBILE]) {
      test(`paints the ${colorScheme} front door at ${String(viewport.width)}px`, async ({
        page,
      }) => {
        const failures: string[] = [];
        page.on("pageerror", (error) => failures.push(error.message));
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto("/");

        await expect(page.getByRole("heading", { level: 1, name: LANDING_COPY })).toBeVisible();
        await expect(page.getByText(BODY_COPY, { exact: true })).toBeVisible();
        await expect(page.getByText("closed beta", { exact: true })).toBeVisible();

        const action = page.getByRole("button", { name: "log in with bluesky" });
        await expect(action).toBeVisible();
        await expect(action).toBeDisabled();
        await page.evaluate(() => document.fonts.ready);

        const loadedFaces = await page.evaluate(() =>
          Array.from(document.fonts)
            .filter((face) => face.status === "loaded")
            .map((face) => face.family.replaceAll('"', "")),
        );
        expect(loadedFaces).toEqual(
          expect.arrayContaining(["Instrument Serif", "Instrument Sans", "Departure Mono"]),
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          viewport.width,
        );
        await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
        await expect(page).toHaveTitle("benday // bluesky client");
        expect(failures).toEqual([]);
      });
    }
  }

  test("keeps the glass still and text selectable with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => getComputedStyle(document.body, "::before").animationName),
    ).toBe("none");

    await page.getByText(BODY_COPY, { exact: true }).dblclick({ position: { x: 12, y: 12 } });
    expect(await page.evaluate(() => window.getSelection()?.toString().trim())).toBe("access");
  });

  test("skips into the route with the skip link", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    await expect(page).toHaveURL(/\/$/);
  });

  test("keeps fragment focus and history on a query route", async ({ page }) => {
    await page.goto("/feed?x=1");
    const before = await page.evaluate(() => history.length);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    await expect(page).toHaveURL("/feed?x=1");
    expect(await page.evaluate(() => history.length)).toBe(before);
  });

  test("decides the stored scheme before the app bundle runs", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(
        "benday:settings",
        JSON.stringify({
          state: { appearance: "light", keyboardShortcuts: true, imageEffects: true },
          version: 3,
        }),
      );
    });
    await page.route("**/assets/index-*.js", (route) => route.abort());
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f4f2ef");
  });

  test("keeps the served artifact identifiable", async ({ request }) => {
    const response = await request.get("/build-identity.json");
    expect(response.ok()).toBe(true);
    const body: unknown = await response.json();
    expect(isRecord(body)).toBe(true);
    const sourceSha = isRecord(body) ? body["sourceSha"] : undefined;
    const files = isRecord(body) ? body["files"] : undefined;
    expect(typeof sourceSha).toBe("string");
    expect(Array.isArray(files)).toBe(true);
    const names = Array.isArray(files) ? files.filter((file) => typeof file === "string") : [];
    expect(names.some((file) => file.endsWith(".js"))).toBe(true);
  });

  test("serves the oauth metadata as json and the shell for a deep link", async ({ request }) => {
    const metadata = await request.get("/oauth-client-metadata.json");
    expect(metadata.headers()["content-type"]).toContain("application/json");
    const body: unknown = await metadata.json();
    expect(isRecord(body)).toBe(true);
    const scope = isRecord(body) ? body["scope"] : undefined;
    expect(typeof scope).toBe("string");
    const grants = typeof scope === "string" ? scope.split(" ") : [];
    const resources = new Set(grants.map((grant) => grant.split(":")[0]));
    expect(resources.size).toBe(3);
    expect([...resources]).toEqual(expect.arrayContaining(["atproto", "repo", "rpc"]));

    const records = grants.filter((grant) => grant.startsWith("repo:"));
    expect(records).toHaveLength(5);
    expect(records.map((grant) => grant.split("?")[0])).toEqual(
      expect.arrayContaining([
        "repo:app.bsky.feed.like",
        "repo:app.bsky.feed.post",
        "repo:app.bsky.feed.repost",
        "repo:app.bsky.graph.block",
        "repo:app.bsky.graph.follow",
      ]),
    );
    for (const grant of records) {
      const actions = new URLSearchParams(grant.split("?")[1]).getAll("action");
      expect(actions).toHaveLength(2);
      expect(actions).toEqual(expect.arrayContaining(["create", "delete"]));
    }

    const rpcs = grants.filter((grant) => grant.startsWith("rpc:"));
    expect(rpcs).toHaveLength(11);
    expect(rpcs.map((grant) => grant.split("?")[0])).toEqual(
      expect.arrayContaining([
        "rpc:app.bsky.actor.getPreferences",
        "rpc:app.bsky.actor.getProfile",
        "rpc:app.bsky.actor.getProfiles",
        "rpc:app.bsky.feed.getFeed",
        "rpc:app.bsky.feed.getFeedGenerators",
        "rpc:app.bsky.feed.getPosts",
        "rpc:app.bsky.feed.sendInteractions",
        "rpc:app.bsky.graph.muteActor",
        "rpc:app.bsky.graph.unmuteActor",
        "rpc:app.bsky.notification.listNotifications",
        "rpc:app.bsky.notification.updateSeen",
      ]),
    );
    for (const grant of rpcs) {
      const [method, query] = grant.split("?");
      expect(new URLSearchParams(query).get("aud")).toBe(
        method === "rpc:app.bsky.feed.sendInteractions" ? "*" : "did:web:api.bsky.app#bsky_appview",
      );
    }
    expect(isRecord(body) ? body["redirect_uris"] : null).toEqual(["https://benday.qex.at/feed"]);

    const deep = await request.get("/feed?x=1");
    expect(deep.ok()).toBe(true);
    expect(await deep.text()).toContain('<div id="root"></div>');
  });
});
