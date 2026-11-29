import type { ProjectWorkspaceData } from "./project-workspace";

const scenes: Record<
  string,
  { headline: string; description: string; branch: string }
> = {
  "Customer portal": {
    headline: "A calmer way to serve customers.",
    description: "Accounts, conversations, and support in one place.",
    branch: "customer-accounts",
  },
  "Launch research": {
    headline: "Make the next launch count.",
    description: "Ideas, interviews, and insights for the whole team.",
    branch: "research-insights",
  },
  "Commerce studio": {
    headline: "A storefront that feels like you.",
    description: "The essentials for a thoughtful shopping experience.",
    branch: "storefront-layout",
  },
  "Operations console": {
    headline: "Stay on top of the details.",
    description: "A clear view of the work behind the scenes.",
    branch: "operations-summary",
  },
};

const activityDays: [number, number, number][] = [
  [412, 63, 2],
  [568, 81, 3],
  [331, 48, 0],
  [279, 41, 1],
  [627, 89, 4],
  [458, 72, 2],
  [384, 57, 1],
  [302, 46, 0],
  [244, 38, 0],
  [517, 76, 3],
  [742, 110, 5],
  [463, 64, 1],
  [591, 85, 2],
  [348, 54, 0],
  [286, 43, 1],
  [641, 92, 3],
  [479, 71, 2],
  [812, 121, 6],
  [506, 68, 1],
  [357, 52, 0],
  [294, 45, 0],
  [573, 83, 3],
  [695, 98, 4],
  [452, 67, 1],
  [629, 91, 3],
  [388, 58, 2],
  [267, 42, 0],
  [714, 101, 4],
  [536, 79, 2],
  [461, 69, 1],
  [526, 78, 2],
  [719, 103, 4],
  [408, 61, 1],
  [351, 53, 0],
  [804, 118, 5],
  [582, 84, 3],
  [493, 73, 2],
  [376, 57, 0],
  [309, 46, 1],
  [648, 94, 4],
  [967, 139, 7],
  [604, 87, 2],
  [781, 109, 4],
  [452, 65, 1],
  [364, 55, 0],
  [837, 120, 5],
  [623, 91, 3],
  [1108, 156, 8],
  [689, 98, 3],
  [478, 72, 1],
  [386, 58, 0],
  [754, 108, 4],
  [913, 131, 6],
  [596, 86, 2],
  [821, 117, 5],
  [508, 74, 2],
  [342, 51, 0],
  [941, 134, 6],
  [706, 101, 3],
  [602, 88, 2],
];

export function demoProjectWorkspaceData(name: string): ProjectWorkspaceData {
  const scene = scenes[name] ?? {
    headline: `Welcome to ${name}.`,
    description: "A sample preview of this Project workspace.",
    branch: "project-overview",
  };
  const index = Math.max(0, Object.keys(scenes).indexOf(name));
  const slug = name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  return {
    scene: {
      headline: scene.headline,
      description: scene.description,
      address: `${slug}.example`,
    },
    activity: {
      from: "2026-08-02",
      through: "2026-09-30",
      observations: activityDays.map(([requests, visitors, builds], day) => ({
        date: new Date(Date.UTC(2026, 7, 2 + day)).toISOString().slice(0, 10),
        requests: Math.round(requests * (1 + index * 0.42)),
        visitors: Math.round(visitors * (1 + index * 0.28)),
        builds: builds + (day % (index + 3) === 0 ? index : 0),
      })),
    },
    branches: [
      {
        name: `feature/${scene.branch}`,
        status: "Preview",
        updated: "2 hours ago",
      },
      { name: `fix/${slug}-navigation`, status: "Ready", updated: "Yesterday" },
      {
        name: `design/${slug}-polish`,
        status: "Building",
        updated: "3 days ago",
      },
    ],
  };
}
