"use client";
/** Screen table for the single-page demo. */
import type { ComponentType } from "react";

import { usePathInfo } from "@/lib/nav";
import AdvanceScreen from "@/screens/advance";
import CihMobileScreen from "@/screens/cih-mobile";
import DeclarationScreen from "@/screens/declaration";
import GlovoHome from "@/screens/glovo-home";
import GuardScreen from "@/screens/guard";
import OnboardingConsent from "@/screens/onboarding-consent";
import OnboardingContract from "@/screens/onboarding-contract";
import OnboardingId from "@/screens/onboarding-id";
import OnboardingOtp from "@/screens/onboarding-otp";
import OnboardingReady from "@/screens/onboarding-ready";
import OnboardingSelfie from "@/screens/onboarding-selfie";
import PassportScreen from "@/screens/passport";
import PayoutScreen from "@/screens/payout";
import SplitScreen from "@/screens/split";
import WalletScreen from "@/screens/wallet";
import WelcomeScreen from "@/screens/welcome";

export const ROUTES: Record<string, ComponentType> = {
  "/": GlovoHome,
  "/khlass": WalletScreen,
  "/khlass/welcome": WelcomeScreen,
  "/khlass/onboarding/id": OnboardingId,
  "/khlass/onboarding/selfie": OnboardingSelfie,
  "/khlass/onboarding/contract": OnboardingContract,
  "/khlass/onboarding/otp": OnboardingOtp,
  "/khlass/onboarding/ready": OnboardingReady,
  "/khlass/onboarding/consent": OnboardingConsent,
  "/khlass/split": SplitScreen,
  "/khlass/payout": PayoutScreen,
  "/khlass/declaration": DeclarationScreen,
  "/khlass/guard": GuardScreen,
  "/khlass/passport": PassportScreen,
  "/khlass/advance": AdvanceScreen,
  "/cih": CihMobileScreen,
};

export function PhoneScreen() {
  const { pathname } = usePathInfo();
  const Screen = ROUTES[pathname] ?? GlovoHome;
  return <Screen key={pathname} />;
}
