import { Link } from "@tanstack/react-router";

import { Container } from "@/components/container";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

type CheckoutSuccessSearchParams = {
  error?: string | string[];
  error_description?: string | string[];
};

const getFirstParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export const getCheckoutSuccessCopy = (
  searchParams: CheckoutSuccessSearchParams = {},
  billingDemo = false,
) => {
  const error = getFirstParam(searchParams.error);
  const errorDescription = getFirstParam(searchParams.error_description);

  if (error) {
    return {
      description:
        errorDescription ||
        "Checkout did not complete. Sign in and try again, or contact support if this keeps happening.",
      isError: true,
      title: error,
    };
  }

  if (billingDemo)
    return {
      description:
        "Open Billing to check your saved test plan, then try the protected example. If you checked out as a guest, finish account setup and sign in first. Access comes from verified payment state.",
      isError: false,
      title: "Check your test purchase",
    };

  return {
    description:
      "Your checkout completed. If you bought as a guest, check your setup email to finish creating your account.",
    isError: false,
    title: "Payment successful",
  };
};

export default function CheckoutSuccessPage({
  searchParams,
  billingDemo = false,
}: {
  searchParams?: CheckoutSuccessSearchParams;
  billingDemo?: boolean;
}) {
  const copy = getCheckoutSuccessCopy(searchParams, billingDemo);

  return (
    <main className="py-24 sm:py-32">
      <Container>
        <Card className="mx-auto max-w-xl">
          <CardHeader>
            <h1 className="text-3xl leading-none font-semibold">
              {copy.title}
            </h1>
            <CardDescription>{copy.description}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row">
            {copy.isError ? (
              <Button asChild>
                <Link to="/signin">Sign in</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link to={billingDemo ? "/dashboard/billing" : "/dashboard"}>
                  {billingDemo ? "Check Billing" : "Go to dashboard"}
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link
                to={copy.isError ? "/pricing/subscription" : "/docs/$"}
                params={copy.isError ? undefined : { _splat: billingDemo ? "customization/premium-example" : "" }}
              >
                {copy.isError
                  ? "Back to plans"
                  : billingDemo
                    ? "Open protected example"
                    : "Browse docs"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </Container>
    </main>
  );
}
