import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "PriceWatch — Buy it when the price is right",
  description:
    "Track products across Amazon, Flipkart, Croma and Reliance Digital. See price history, compare stores and get an alert when the price drops.",
};

export default function HomePage() {
  return <LandingPage />;
}
