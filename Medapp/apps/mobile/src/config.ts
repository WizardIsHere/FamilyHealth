export const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

/** Public demo build: one-tap sign-in to the sample family, report uploads turned off. */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1";
export const DEMO_LOGIN = { email: "demo@familyhealth.app", password: "demo-password" };
