import * as fs from 'node:fs';
import * as path from 'node:path';
import { PROD_BASE_URL, VERCEL_AUTOMATION_BYPASS_SECRET } from './prod';

const LINK_POLL_TIMEOUT_MS = Number(
  process.env.COREMVP_ONBOARDING_LINK_POLL_TIMEOUT_MS || 180000,
);
const LINK_POLL_INTERVAL_MS = Number(
  process.env.COREMVP_ONBOARDING_LINK_POLL_INTERVAL_MS || 5000,
);
const ONBOARDING_LINK_SOURCE =
  process.env.COREMVP_ONBOARDING_LINK_SOURCE ||
  (process.env.COREMVP_CUSTOMER_ONBOARDING_LINK_FILE ||
  process.env.COREMVP_ONBOARDING_LINK_FILE
    ? 'customer_email_file'
    : '');
const ONBOARDING_LINK_FILE =
  process.env.COREMVP_CUSTOMER_ONBOARDING_LINK_FILE ||
  process.env.COREMVP_ONBOARDING_LINK_FILE ||
  '';
const HOSTED_BACKEND_URL = process.env.COREMVP_HOSTED_BACKEND_URL || '';
const TEST_CAPTURE_TOKEN = process.env.TEST_EMAIL_CAPTURE_TOKEN || '';

type CustomerOnboardingLinkProof = {
  recoveryLink: string;
};

type WaitForCustomerOnboardingLinkOptions = {
  runId?: string;
};

function normalizeRecoveryLink(recoveryLink: string) {
  const parsed = new URL(recoveryLink);
  if (parsed.searchParams.has('redirect_to')) {
    parsed.searchParams.set(
      'redirect_to',
      new URL('/auth/callback', PROD_BASE_URL).toString(),
    );
  }
  return parsed.toString();
}

function extractRecoveryLink(text: string) {
  const urls = text.match(/https?:\/\/[^\s'",}<>]+/g) ?? [];
  const recoveryLink = urls.find((url) => {
    const decoded = decodeURIComponent(url);
    return /type=recovery|\/auth\/v1\/verify|access_token|refresh_token/i.test(
      decoded,
    );
  });

  return recoveryLink ? normalizeRecoveryLink(recoveryLink) : undefined;
}

function readOnboardingLinkFile() {
  if (!ONBOARDING_LINK_FILE || !fs.existsSync(ONBOARDING_LINK_FILE)) {
    return '';
  }

  return fs.readFileSync(ONBOARDING_LINK_FILE, 'utf8');
}

async function waitForCustomerEmailFileLink(): Promise<
  CustomerOnboardingLinkProof
> {
  if (!ONBOARDING_LINK_FILE) {
    throw new Error(
      'Hosted account setup proof requires COREMVP_CUSTOMER_ONBOARDING_LINK_FILE pointing to an inbox-observed email artifact. Provider logs are not accepted as the setup-link source.',
    );
  }

  const deadline = Date.now() + LINK_POLL_TIMEOUT_MS;
  const sourceFile = path.resolve(ONBOARDING_LINK_FILE);

  while (Date.now() < deadline) {
    const fileContent = readOnboardingLinkFile();
    const recoveryLink = extractRecoveryLink(fileContent);

    if (recoveryLink) {
      return { recoveryLink };
    }

    await new Promise((resolve) => setTimeout(resolve, LINK_POLL_INTERVAL_MS));
  }

  throw new Error(
    `Timed out waiting for a customer-observed onboarding link in ${sourceFile}. The hosted proof must use real email or inbox automation, not Vercel logs.`,
  );
}

async function fetchCapturedOnboardingLink(email: string, runId: string) {
  const paths = [
    '/api/testing/email-captures/onboarding',
    '/testing/email-captures/onboarding',
  ];
  let lastEndpoint = '';

  for (const pathname of paths) {
    const endpoint = new URL(pathname, HOSTED_BACKEND_URL);
    endpoint.searchParams.set('email', email);
    endpoint.searchParams.set('e2eRunId', runId);
    endpoint.searchParams.set('runId', runId);
    const artifactEndpoint = `${endpoint.origin}${endpoint.pathname}`;
    lastEndpoint = artifactEndpoint;

    const headers: Record<string, string> = {
      authorization: `Bearer ${TEST_CAPTURE_TOKEN}`,
    };

    if (VERCEL_AUTOMATION_BYPASS_SECRET) {
      headers['x-vercel-protection-bypass'] = VERCEL_AUTOMATION_BYPASS_SECRET;
    }

    const response = await fetch(endpoint, { headers });

    if (response.status === 404) {
      continue;
    }

    if (!response.ok) {
      throw new Error(
        `Test email capture lookup failed with HTTP ${response.status}: ${await response.text()}`,
      );
    }

    const body = await response.json();
    const rawSetupLink =
      body?.data?.passwordSetupLink ||
      body?.data?.PasswordSetupLink ||
      body?.data?.setupLink ||
      body?.data?.recoveryLink;
    const recoveryLink =
      typeof rawSetupLink === 'string'
        ? normalizeRecoveryLink(rawSetupLink)
        : undefined;

    return { endpoint: artifactEndpoint, recoveryLink };
  }

  return { endpoint: lastEndpoint, recoveryLink: undefined };
}

async function waitForTestCaptureLink(
  email: string,
  options: WaitForCustomerOnboardingLinkOptions,
): Promise<CustomerOnboardingLinkProof> {
  if (!HOSTED_BACKEND_URL || !TEST_CAPTURE_TOKEN || !options.runId) {
    throw new Error(
      'Test-capture onboarding proof requires COREMVP_HOSTED_BACKEND_URL, TEST_EMAIL_CAPTURE_TOKEN, and a per-test runId.',
    );
  }

  const deadline = Date.now() + LINK_POLL_TIMEOUT_MS;
  let endpoint = '';

  while (Date.now() < deadline) {
    const lookup = await fetchCapturedOnboardingLink(email, options.runId);
    endpoint = lookup.endpoint;

    if (lookup.recoveryLink) {
      return { recoveryLink: lookup.recoveryLink };
    }

    await new Promise((resolve) => setTimeout(resolve, LINK_POLL_INTERVAL_MS));
  }

  throw new Error(
    `Timed out waiting for test-captured onboarding link for run ${options.runId} from ${endpoint || HOSTED_BACKEND_URL}.`,
  );
}

export async function waitForCustomerOnboardingLink(
  email: string,
  options: WaitForCustomerOnboardingLinkOptions = {},
): Promise<CustomerOnboardingLinkProof> {
  if (ONBOARDING_LINK_SOURCE === 'test_capture') {
    return waitForTestCaptureLink(email, options);
  }

  if (
    ONBOARDING_LINK_SOURCE === 'customer_email_file' ||
    ONBOARDING_LINK_SOURCE === 'customer-visible-email-file'
  ) {
    return waitForCustomerEmailFileLink();
  }

  throw new Error(
    'Hosted account setup proof requires COREMVP_ONBOARDING_LINK_SOURCE=test_capture or COREMVP_CUSTOMER_ONBOARDING_LINK_FILE pointing to an inbox-observed email artifact. Vercel logs are not accepted.',
  );
}
