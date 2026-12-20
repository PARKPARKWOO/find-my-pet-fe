export const productionBuild = process.env.FMP_TEST_PRODUCTION_BUILD === "1";
export const APP_ORIGIN = productionBuild ? "http://127.0.0.1:48160" : "http://127.0.0.1:4310";
export const FIXTURE_ORIGIN = productionBuild ? "http://127.0.0.1:48161" : "http://127.0.0.1:4311";
