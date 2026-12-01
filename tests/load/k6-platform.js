import http from "k6/http";
import { check, sleep } from "k6";

/**
 * LangRoom k6 Load Test Scenario (T-0154)
 * Usage: k6 run -e BASE_URL=https://staging.langroom.app tests/load/k6-platform.js
 */
export const options = {
  stages: [
    { duration: "30s", target: 25 },
    { duration: "1m", target: 100 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export default function () {
  const homeRes = http.get(`${BASE_URL}/`);
  check(homeRes, {
    "home status 200": (r) => r.status === 200,
    "home has HSTS or HTML": (r) => r.body && r.body.includes("LangRoom"),
  });

  const gamesRes = http.get(`${BASE_URL}/games`);
  check(gamesRes, { "games status 200": (r) => r.status === 200 });

  const eventsRes = http.get(`${BASE_URL}/events`);
  check(eventsRes, { "events status 200": (r) => r.status === 200 });

  const unauthApi = http.get(`${BASE_URL}/api/admin/audit-logs`);
  check(unauthApi, { "admin api rejects unauth with 401": (r) => r.status === 401 });

  sleep(1);
}
