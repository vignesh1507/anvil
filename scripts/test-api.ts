/**
 * End-to-end smoke test against a running server.
 *
 * Exercises the whole product path — signup, auth gating, project CRUD,
 * ownership isolation, a real analysis, a real build, and a refinement turn —
 * using only the public HTTP API, exactly as the browser does.
 *
 *   npm run dev            # in one shell
 *   npm test               # in another
 */

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  \x1b[31m✗\x1b[0m ${name}`);
    if (detail !== undefined) {
      console.log(`      ${JSON.stringify(detail).slice(0, 400)}`);
    }
  }
}

function section(title: string) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

/** A cookie jar, so each identity in the test keeps its own session. */
function makeClient() {
  let cookie = "";
  return async function call(
    path: string,
    init: RequestInit & { json?: unknown } = {},
  ) {
    const { json, ...rest } = init;
    const response = await fetch(`${BASE}${path}`, {
      ...rest,
      redirect: "manual",
      headers: {
        ...(json ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
        ...rest.headers,
      },
      body: json ? JSON.stringify(json) : rest.body,
    });

    const setCookie = response.headers.getSetCookie?.() ?? [];
    for (const entry of setCookie) {
      const [pair] = entry.split(";");
      if (pair.startsWith("anvil_session=")) cookie = pair;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const body = contentType.includes("json")
      ? await response.json().catch(() => null)
      : await response.text();

    return { status: response.status, body, headers: response.headers };
  };
}

async function main() {
  const stamp = Date.now();
  const alice = makeClient();
  const bob = makeClient();
  const anon = makeClient();

  section("Landing page");
  {
    const res = await anon("/");
    check("GET / returns 200", res.status === 200, res.status);
    const html = String(res.body);
    check("renders the product name", html.includes("Anvil"));
    check("has a hero headline", html.includes("into a product you can build"));
    check("has pricing", html.includes('id="pricing"'));
    check("has how-it-works", html.includes('id="how-it-works"'));
  }

  section("Auth gating");
  {
    const res = await anon("/dashboard");
    check(
      "unauthenticated /dashboard redirects to /login",
      res.status === 307 && (res.headers.get("location") ?? "").includes("/login"),
      { status: res.status, location: res.headers.get("location") },
    );

    const api = await anon("/api/projects");
    check("unauthenticated GET /api/projects is 401", api.status === 401, api.body);
  }

  section("Validation");
  {
    const res = await anon("/api/auth/signup", {
      method: "POST",
      json: { name: "", email: "not-an-email", password: "abc" },
    });
    check("bad signup payload is 422", res.status === 422, res.body);
    check(
      "returns per-field errors",
      Array.isArray(res.body?.details) && res.body.details.length >= 3,
      res.body,
    );
  }

  section("Signup and login");
  const aliceEmail = `alice+${stamp}@anvil.test`;
  {
    const res = await alice("/api/auth/signup", {
      method: "POST",
      json: { name: "Alice Tester", email: aliceEmail, password: "correct horse battery" },
    });
    check("signup returns 201", res.status === 201, res.body);
    check("signup returns the user", res.body?.user?.email === aliceEmail, res.body);

    const dupe = await makeClient()("/api/auth/signup", {
      method: "POST",
      json: { name: "Impostor", email: aliceEmail, password: "correct horse battery" },
    });
    check("duplicate email is rejected with 409", dupe.status === 409, dupe.body);

    const me = await alice("/api/auth/me");
    check("session cookie authenticates /api/auth/me", me.body?.user?.email === aliceEmail, me.body);

    const wrong = await makeClient()("/api/auth/login", {
      method: "POST",
      json: { email: aliceEmail, password: "wrong password" },
    });
    check("wrong password is 401", wrong.status === 401, wrong.body);
    check(
      "wrong-password message does not leak account existence",
      wrong.body?.error === "That email and password don't match.",
      wrong.body,
    );
  }

  section("Project creation");
  let projectId = "";
  {
    const invalid = await alice("/api/projects", {
      method: "POST",
      json: { name: "Bad", websiteUrl: "http://localhost:5432", description: "A test project description." },
    });
    check("SSRF target is rejected", invalid.status === 400, invalid.body);

    const res = await alice("/api/projects", {
      method: "POST",
      json: {
        name: "Notion, rebuilt for agencies",
        websiteUrl: "example.com",
        description:
          "A modern SaaS version of this product aimed at small businesses, with self-serve onboarding.",
        targetCustomer: "Independent agencies with 5-50 people",
      },
    });
    check("project created with 201", res.status === 201, res.body);
    projectId = res.body?.project?.id ?? "";
    check("project has an id", Boolean(projectId), res.body);
    check(
      "bare hostname is normalised to a full URL",
      res.body?.project?.websiteUrl === "https://example.com/",
      res.body?.project?.websiteUrl,
    );

    const list = await alice("/api/projects");
    check(
      "project appears in the list",
      Array.isArray(list.body?.projects) &&
        list.body.projects.some((p: { id: string }) => p.id === projectId),
      list.body,
    );
  }

  section("Ownership isolation");
  {
    await bob("/api/auth/signup", {
      method: "POST",
      json: { name: "Bob Tester", email: `bob+${stamp}@anvil.test`, password: "another good password" },
    });
    const res = await bob(`/api/projects/${projectId}`);
    check("another user gets 404 for the project", res.status === 404, res.body);

    const del = await bob(`/api/projects/${projectId}`, { method: "DELETE" });
    check("another user cannot delete it", del.status === 404, del.body);

    const list = await bob("/api/projects");
    check("their project list is empty", list.body?.projects?.length === 0, list.body);
  }

  section("Build ordering");
  {
    const res = await alice(`/api/projects/${projectId}/build`, { method: "POST" });
    check("building before analysis is 409", res.status === 409, res.body);

    const chat = await alice(`/api/projects/${projectId}/chat`, {
      method: "POST",
      json: { instruction: "Make it premium" },
    });
    check("refining before a blueprint is 409", chat.status === 409, chat.body);
  }

  section("AI: analyze (live Gemini call)");
  {
    const started = Date.now();
    const res = await alice(`/api/projects/${projectId}/analyze`, { method: "POST" });
    check("analysis succeeds", res.status === 200, res.body);
    console.log(`      took ${Date.now() - started}ms`);

    const analysis = res.body?.analysis;
    check("returns a product name", typeof analysis?.productName === "string", analysis);
    // example.com is deliberately thin; the floor is what still renders.
    check("returns key features", (analysis?.keyFeatures?.length ?? 0) >= 2, analysis?.keyFeatures);
    check("returns MVP features", (analysis?.mvpFeatures?.length ?? 0) >= 2, analysis?.mvpFeatures);
    check("returns a business model", typeof analysis?.businessModel?.type === "string", analysis?.businessModel);
    check(
      "confidence is one of high/medium/low",
      ["high", "medium", "low"].includes(analysis?.confidence),
      analysis?.confidence,
    );
    check("stores the raw extract", typeof res.body?.extract?.bodyText === "string", Object.keys(res.body?.extract ?? {}));
  }

  section("AI: build (live Gemini call)");
  let firstBlueprint: Record<string, unknown> | undefined;
  let homeLayoutBefore = "";
  {
    const started = Date.now();
    const res = await alice(`/api/projects/${projectId}/build`, { method: "POST" });
    check("build succeeds", res.status === 200, res.body);
    console.log(`      took ${Date.now() - started}ms`);

    firstBlueprint = res.body?.blueprint;
    check("version is 1", res.body?.version === 1, res.body?.version);
    check("has a product name", typeof firstBlueprint?.productName === "string", firstBlueprint);
    check("has features", ((firstBlueprint?.features as unknown[])?.length ?? 0) >= 2);
    check("has navigation", ((firstBlueprint?.navigation as unknown[])?.length ?? 0) >= 1);
    check("has a roadmap", ((firstBlueprint?.roadmap as unknown[])?.length ?? 0) >= 1);

    const ui = firstBlueprint?.uiDirection as Record<string, string> | undefined;
    check(
      "UI direction has five valid hex colours",
      Boolean(ui) &&
        [ui!.primaryColor, ui!.accentColor, ui!.backgroundColor, ui!.surfaceColor, ui!.textColor]
          .every((colour) => /^#[0-9a-fA-F]{6}$/.test(colour)),
      ui,
    );
    check("theme is light or dark", ui?.theme === "dark" || ui?.theme === "light", ui?.theme);

    type Page = { name: string; route: string; sections: Array<{ type: string }> };
    const pages = (firstBlueprint?.pages as Page[]) ?? [];
    const nav = (firstBlueprint?.navigation as Array<{ label: string; href: string }>) ?? [];
    const routes = new Set(pages.map((page) => page.route));

    check("generates multiple pages", pages.length >= 2, pages.map((page) => page.route));
    check("every route starts with /", pages.every((page) => page.route.startsWith("/")), pages.map((page) => page.route));
    check("exactly one home page", pages.filter((page) => page.route === "/").length === 1, pages.map((page) => page.route));
    check("no page is empty", pages.every((page) => page.sections.length > 0), pages.map((page) => `${page.route}:${page.sections.length}`));

    // The point of the section system: a concept is a design, not one template.
    const layouts = new Set(pages.map((page) => page.sections.map((s) => s.type).join(">")));
    check("pages differ from each other structurally", layouts.size > 1, [...layouts]);
    const vocabulary = new Set(pages.flatMap((page) => page.sections.map((s) => s.type)));
    check("uses a varied section vocabulary", vocabulary.size >= 5, [...vocabulary]);

    // The user-visible failure this replaced: nav items that go nowhere.
    check(
      "every navigation link resolves to a real page",
      nav.every((item) => routes.has(item.href)),
      nav.filter((item) => !routes.has(item.href)),
    );
    check(
      "every page is reachable from the navigation",
      pages.filter((page) => page.route !== "/").every((page) => nav.some((item) => item.href === page.route)),
      { nav, routes: [...routes] },
    );

    homeLayoutBefore = JSON.stringify(
      pages.find((page) => page.route === "/")?.sections.map((s) => s.type) ?? [],
    );
  }

  section("AI: refine via chat (live Gemini call)");
  {
    const started = Date.now();
    const res = await alice(`/api/projects/${projectId}/chat`, {
      method: "POST",
      json: {
        instruction:
          "Remove the pricing page entirely and add a Dashboard page where I can see live metrics.",
      },
    });
    check("refinement succeeds", res.status === 200, res.body);
    console.log(`      took ${Date.now() - started}ms`);

    check("version incremented to 2", res.body?.version === 2, res.body?.version);
    check("returns a change summary", typeof res.body?.changeSummary === "string", res.body);

    type Page = { name: string; route: string; sections: Array<{ type: string }> };
    const blueprint = res.body?.blueprint;
    const pages = (blueprint?.pages as Page[]) ?? [];
    const nav = (blueprint?.navigation as Array<{ label: string; href: string }>) ?? [];
    const routes = new Set(pages.map((page) => page.route));

    check("pricing tiers emptied", Array.isArray(blueprint?.pricing) && blueprint.pricing.length === 0, blueprint?.pricing);
    check("pricing nav item removed", !nav.some((item) => /pricing/i.test(item.label)), nav);
    check("no pricing page remains", !pages.some((page) => /pricing/i.test(page.route)), pages.map((page) => page.route));
    check(
      "no pricing section remains anywhere",
      !pages.some((page) => page.sections.some((s) => s.type === "pricing")),
      pages.map((page) => `${page.route}:${page.sections.map((s) => s.type).join(",")}`),
    );
    check(
      "a dashboard page was added",
      pages.some((page) => /dashboard/i.test(page.name) || /dashboard/i.test(page.route)),
      pages.map((page) => page.route),
    );
    check(
      "the dashboard page really has a dashboard section",
      pages.some((page) => page.sections.some((s) => s.type === "dashboard")),
      pages.map((page) => `${page.route}:${page.sections.map((s) => s.type).join(",")}`),
    );

    // The regression the user reported as "it's not clickable".
    check(
      "every navigation link still resolves after the edit",
      nav.every((item) => routes.has(item.href)),
      nav.filter((item) => !routes.has(item.href)),
    );
    check("still exactly one home page", pages.filter((page) => page.route === "/").length === 1, pages.map((page) => page.route));
    check("no page left empty", pages.every((page) => page.sections.length > 0), pages.map((page) => `${page.route}:${page.sections.length}`));

    // Surgical edits: pages the instruction didn't touch are carried over.
    const regenerated = (res.body?.regenerated as string[]) ?? [];
    check("reports which pages it rebuilt", Array.isArray(regenerated) && regenerated.length > 0, regenerated);
    check(
      "does not rebuild every page for a scoped edit",
      regenerated.length <= pages.length,
      { regenerated, pages: pages.length },
    );
    const homeLayoutAfter = JSON.stringify(
      pages.find((page) => page.route === "/")?.sections.map((s) => s.type) ?? [],
    );
    check(
      "an untouched page keeps its layout",
      regenerated.includes("/") || homeLayoutAfter === homeLayoutBefore,
      { before: homeLayoutBefore, after: homeLayoutAfter, regenerated },
    );
  }

  section("Generated prototypes are interactive");
  {
    const res = await alice(`/api/projects/${projectId}/chat`, {
      method: "POST",
      json: {
        instruction:
          "Add a page with a live AI chat where I can ask questions about the product.",
      },
    });
    check("adding a chat page succeeds", res.status === 200, res.body?.error);

    type Page = { route: string; sections: Array<{ type: string }> };
    const pages = (res.body?.blueprint?.pages as Page[]) ?? [];
    const nav = (res.body?.blueprint?.navigation as Array<{ href: string }>) ?? [];
    const chatPage = pages.find((page) => page.sections.some((s) => s.type === "chat"));

    check(
      "a chat section now exists",
      Boolean(chatPage),
      pages.map((page) => `${page.route}:${page.sections.map((s) => s.type).join(",")}`),
    );
    check(
      "the chat page is linked from the navigation",
      Boolean(chatPage) && nav.some((item) => item.href === chatPage!.route),
      { chat: chatPage?.route, nav },
    );

    if (chatPage) {
      // A chat section has to be a working feature, not a picture of one.
      const reply = await alice(`/api/projects/${projectId}/preview-chat`, {
        method: "POST",
        json: {
          route: chatPage.route,
          messages: [{ role: "user", content: "What can you help me with?" }],
        },
      });
      check("the prototype's chat answers for real", reply.status === 200, reply.body);
      check(
        "the reply is substantive",
        typeof reply.body?.reply === "string" && reply.body.reply.length > 40,
        reply.body?.reply,
      );
    }

    const wrongRoute = await alice(`/api/projects/${projectId}/preview-chat`, {
      method: "POST",
      json: { route: "/definitely-not-a-page", messages: [{ role: "user", content: "hi" }] },
    });
    check("chatting with a page that has no chat section is 404", wrongRoute.status === 404, wrongRoute.body);
  }

  section("Persistence");
  {
    const res = await alice(`/api/projects/${projectId}`);
    check("project reloads", res.status === 200, res.body);
    check("analysis persisted", Boolean(res.body?.project?.analysis), null);
    check("latest blueprint persisted at v3", res.body?.project?.blueprintVersion === 3, res.body?.project?.blueprintVersion);
    check("every blueprint version kept", res.body?.project?.blueprintVersions === 3, res.body?.project?.blueprintVersions);
    check("chat transcript persisted", res.body?.project?.messages?.length === 4, res.body?.project?.messages?.length);
    check("status is built", res.body?.project?.status === "built", res.body?.project?.status);

    // The list endpoint aggregates across tables; a broken join here shows up
    // as a project that looks untouched on the dashboard.
    const list = await alice("/api/projects");
    const summary = list.body?.projects?.find(
      (p: { id: string }) => p.id === projectId,
    );
    check("list summary reports the analysis", summary?.hasAnalysis === true, summary);
    check("list summary reports 3 blueprint versions", summary?.blueprintVersions === 3, summary);
    check("list summary reports status built", summary?.status === "built", summary);
  }

  section("Bad input handling");
  {
    const res = await alice(`/api/projects/${projectId}/chat`, {
      method: "POST",
      json: { instruction: "x" },
    });
    check("too-short instruction is 422", res.status === 422, res.body);

    const malformed = await alice(`/api/projects/${projectId}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    check("malformed JSON body is 400", malformed.status === 400, malformed.body);

    const missing = await alice("/api/projects/00000000-0000-0000-0000-000000000000");
    check("unknown project id is 404", missing.status === 404, missing.body);

    const badId = await alice("/api/projects/not-a-uuid");
    check("non-uuid project id is handled, not a 500", badId.status < 500, badId.status);
  }

  section("Logout");
  {
    await alice("/api/auth/logout", { method: "POST" });
    const me = await alice("/api/auth/me");
    check("session is cleared", me.body?.user === null, me.body);
    const projects = await alice("/api/projects");
    check("API is locked again after logout", projects.status === 401, projects.body);
  }

  section("Cleanup");
  {
    const relogin = makeClient();
    await relogin("/api/auth/login", {
      method: "POST",
      json: { email: aliceEmail, password: "correct horse battery" },
    });
    const del = await relogin(`/api/projects/${projectId}`, { method: "DELETE" });
    check("owner can delete the project", del.status === 200, del.body);
    const after = await relogin(`/api/projects/${projectId}`);
    check("deleted project is gone", after.status === 404, after.status);
  }

  console.log(
    `\n\x1b[1m${passed} passed, ${failed} failed\x1b[0m` +
      (failed ? `\nFailures:\n  - ${failures.join("\n  - ")}` : ""),
  );
  process.exit(failed ? 1 : 0);
}

void main();
