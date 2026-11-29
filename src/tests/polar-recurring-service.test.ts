import { expect, test } from "bun:test";

test("recurring services preserve provider ownership and funded/trial authority", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      new URL("./fixtures/polar-recurring-service.ts", import.meta.url)
        .pathname,
    ],
    { env: { ...process.env }, timeout: 10000 },
  );
  expect(result.exitCode).toBe(0);
});

test("the billing portal button sends only its owned target and follows the returned portal", () => {
  const script = `
    import {mock,spyOn} from 'bun:test';
    import assert from 'node:assert/strict';
    import * as React from 'react';
    spyOn(React,'useState').mockImplementation(initial=>[initial,()=>{}]);
    mock.module('use-intl',()=>({useTranslations:()=>key=>key}));
    const {BillingPortalButton}=await import('./src/components/dashboard/billing-portal-button');
    const portal='https://provider.example.test/portal';
    globalThis.window={location:{href:''}};
    for(const target of ['stripe:customer','polar:subscription:owned']) {
      let observed;
      globalThis.fetch=async (url,options)=>{observed={url,options};return Response.json({url:portal});};
      const element=BillingPortalButton({target});
      const button=React.Children.toArray(element.props.children)[0];
      await button.props.onClick();
      assert.equal(observed.url,'/api/billing/portal');
      assert.equal(observed.options.method,'POST');
      assert.deepEqual(JSON.parse(observed.options.body),{target});
      assert.equal(window.location.href,portal);
    }
  `;
  const result = Bun.spawnSync(
    [process.execPath, "--no-env-file", "-e", script],
    {
      cwd: process.cwd(),
      env: { PATH: process.env.PATH },
      timeout: 10000,
    },
  );
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
