import PricingClient from "./pricing-client";

export const metadata = {
  title: "Orchestrator Pricing",
  description: "Canadian-dollar monthly subscriptions for Orchestrator business modules.",
};

export default function PricingPage() {
  return <PricingClient />;
}
