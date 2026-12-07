import { defineRailway, github, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const data = volume("saaliit-data", { sizeMB: 500 });
  const api = service("saaliit", {
    source: github("zcvrdm77fr-dotcom/fastifish", { branch: "main" }),
    healthcheck: "/api/health",
    healthcheckTimeout: 120,
    volumeMounts: { "/data": data },
    env: {
      PORT: "3000",
      SERVE_FRONTEND: "1",
      DATA_DIR: "/data",
      NODE_ENV: "production",
      ALLOWED_ORIGINS: "https://fastfishin.com,https://www.fastfishin.com"
    }
  });
  return project("fastfish-feed", { resources: [api, data] });
});
