// Supply-chain checks for every workspace's npm dependencies, from the one root lockfile. Reads registry
// metadata only; runs nothing.
//
//   node scripts/audit-deps.mjs candidate <pkg…>   before adding a package: the newest version older than
//                                                  the cooldown, who published it, provenance, install
//                                                  scripts and dependencies
//   node scripts/audit-deps.mjs tree               every package the lockfile would install on Linux:
//                                                  publish date inside the cooldown, a publisher different
//                                                  from the previous release's, install scripts, a source
//                                                  other than registry.npmjs.org, missing integrity
//   node scripts/audit-deps.mjs verify             every installed package: the registry's signature over
//                                                  name@version:integrity, and for packages with a SLSA
//                                                  provenance attestation, that it names this exact tarball
//   node scripts/audit-deps.mjs                    tree, then verify
//
// `verify` exists because `npm audit signatures` in npm 10 aborts on provenance-only attestation bundles.
// Exit status is 1 if anything needs a look. COOLDOWN_DAYS (default 14) sets the cooldown.
import { execFile } from "node:child_process";
import { createPublicKey, verify as verifySig } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");
const cooldownDays = Number(process.env.COOLDOWN_DAYS || 14);
const cutoff = new Date(Date.now() - cooldownDays * 86_400_000);
const REGISTRY = "https://registry.npmjs.org";

const view = async (spec, field) =>
  JSON.parse(
    (await run("npm", ["view", spec, ...(field ? [field] : []), "--json"], { maxBuffer: 128e6 })).stdout || "null",
  );
const who = u => (typeof u === "string" ? u : u?.name || "?").replace(/ <.*/, "");
const semver = (a, b) => {
  const x = a.split(".").map(Number),
    y = b.split(".").map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
const enc = name => name.replace("/", "%2f");

async function pool(items, n, fn) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let x; (x = queue.shift()) !== undefined;) await fn(x);
    }),
  );
}

function lockPackages({ installedOnly }) {
  const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8")).packages;
  return Object.entries(lock)
    .filter(([k, v]) => {
      if (!k || k.includes("oxide-wasm32-wasi") || k.endsWith("/fsevents")) return false;
      // The workspaces themselves (packages/*, apps/* and their node_modules links) come from this repo, not npm.
      if (!k.includes("node_modules/") || v.link) return false;
      if (v.os && !v.os.includes("linux")) return false;
      if (v.cpu && !v.cpu.some(c => ["x64", "arm64", "arm"].includes(c))) return false;
      return !installedOnly || existsSync(path.join(root, k, "package.json"));
    })
    .map(([k, v]) => ({ key: k, name: k.replace(/.*node_modules\//, ""), ...v }));
}

async function candidate(names) {
  for (const name of names) {
    const time = await view(name, "time");
    const stable = Object.keys(time)
      .filter(v => /^\d+\.\d+\.\d+$/.test(v) && new Date(time[v]) <= cutoff)
      .sort(semver);
    const ver = stable.at(-1);
    if (!ver) {
      console.log(`\n## ${name}: nothing older than ${cooldownDays} days`);
      continue;
    }
    const m = await view(`${name}@${ver}`);
    const prevPubs = await Promise.all(
      stable.slice(-6, -1).map(v => view(`${name}@${v}`, "_npmUser").catch(() => null)),
    );
    const scripts = Object.entries(m.scripts || {}).filter(([s]) => /install|prepare/.test(s));
    console.log(
      `\n## ${name}@${ver}  (published ${time[ver].slice(0, 10)}; latest ${(await view(name, "dist-tags")).latest})`,
    );
    console.log(
      `  publisher   ${who(m._npmUser)}   (previous releases: ${[...new Set(prevPubs.map(who))].join(", ") || "-"})`,
    );
    console.log(
      `  provenance  ${m.dist?.attestations ? "yes" : "NO"}   install scripts: ${scripts.length ? scripts.map(([k, v]) => `${k}=${v}`).join("; ") : "none"}`,
    );
    console.log(`  repository  ${m.repository?.url ?? m.repository ?? "-"}   license ${m.license}`);
    console.log(`  deps        ${JSON.stringify(m.dependencies ?? {})}`);
  }
  return 0;
}

async function tree() {
  const pkgs = lockPackages({ installedOnly: false });
  let flagged = 0;
  for (const p of pkgs) {
    const problems = [];
    if (p.resolved && new URL(p.resolved).origin !== REGISTRY) problems.push(`source ${p.resolved}`);
    if (!p.integrity) problems.push("no integrity hash");
    if (p.hasInstallScript) problems.push("has an install script");
    if (problems.length) {
      flagged++;
      console.log(`CHECK  ${p.name}@${p.version}: ${problems.join(", ")}`);
    }
  }
  const seen = new Map(pkgs.map(p => [`${p.name}@${p.version}`, p]));
  await pool([...seen.values()], 8, async p => {
    const time = await view(p.name, "time");
    const stable = Object.keys(time)
      .filter(v => /^\d+\.\d+\.\d+$/.test(v))
      .sort((a, b) => new Date(time[a]) - new Date(time[b]));
    const prev = stable[stable.indexOf(p.version) - 1];
    const [pub, prevPub] = await Promise.all([
      view(`${p.name}@${p.version}`, "_npmUser"),
      prev ? view(`${p.name}@${prev}`, "_npmUser") : null,
    ]);
    const att = await view(`${p.name}@${p.version}`, "dist.attestations");
    const notes = [];
    if (new Date(time[p.version]) > cutoff)
      notes.push(`published ${time[p.version].slice(0, 10)}, inside the ${cooldownDays}-day cooldown`);
    // A move to GitHub Actions with provenance is a project adopting trusted publishing, which is fine.
    if (prev && who(pub) !== who(prevPub) && !(who(pub) === "GitHub Actions" && att))
      notes.push(`publisher ${who(pub)}, previous release by ${who(prevPub)}`);
    if (notes.length) {
      flagged++;
      console.log(`CHECK  ${p.name}@${p.version}: ${notes.join("; ")}`);
    }
  });
  console.log(`tree: ${seen.size} packages, ${flagged} to look at`);
  return flagged ? 1 : 0;
}

async function verify() {
  const keys = (await (await fetch(`${REGISTRY}/-/npm/v1/keys`)).json()).keys;
  const keyFor = id => {
    const k = keys.find(k => k.keyid === id);
    return k && createPublicKey({ key: Buffer.from(k.key, "base64"), format: "der", type: "spki" });
  };
  const pkgs = lockPackages({ installedOnly: true });
  let bad = 0,
    prov = 0;
  await pool(pkgs, 8, async p => {
    const m = await (await fetch(`${REGISTRY}/${enc(p.name)}/${p.version}`)).json();
    if (m.dist?.integrity !== p.integrity) {
      bad++;
      return console.log(`FAIL   ${p.name}@${p.version}: lockfile integrity differs from the registry`);
    }
    const signed = (m.dist.signatures || []).some(s => {
      const k = keyFor(s.keyid);
      return (
        k && verifySig("sha256", Buffer.from(`${p.name}@${p.version}:${p.integrity}`), k, Buffer.from(s.sig, "base64"))
      );
    });
    if (!signed) {
      bad++;
      return console.log(`FAIL   ${p.name}@${p.version}: registry signature missing or invalid`);
    }
    if (!m.dist.attestations) return;
    const a = await (await fetch(`${REGISTRY}/-/npm/v1/attestations/${enc(p.name)}@${p.version}`)).json();
    const slsa = a.attestations?.find(x => x.predicateType.startsWith("https://slsa.dev/provenance"));
    if (!slsa) return;
    const stmt = JSON.parse(Buffer.from(slsa.bundle.dsseEnvelope.payload, "base64").toString());
    const digest = Buffer.from(p.integrity.replace(/^sha512-/, ""), "base64").toString("hex");
    if (!stmt.subject.some(s => s.digest.sha512 === digest)) {
      bad++;
      return console.log(`FAIL   ${p.name}@${p.version}: provenance names a different tarball`);
    }
    prov++;
  });
  console.log(
    `verify: ${pkgs.length} installed, signatures checked for all, provenance matched for ${prov}, ${bad} failures`,
  );
  return bad ? 1 : 0;
}

const [cmd, ...rest] = process.argv.slice(2);
const code =
  cmd === "candidate"
    ? await candidate(rest)
    : cmd === "tree"
      ? await tree()
      : cmd === "verify"
        ? await verify()
        : (await tree()) | (await verify());
process.exit(code);
