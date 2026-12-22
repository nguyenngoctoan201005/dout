# Security Policy — DuoT Store

## Supported Versions

Security fixes are applied to the `main` branch.

## Security Architecture Baseline

- **Identity & SSO**: Keycloak 26 OIDC Authorization Code flow with PKCE (`S256`) and browser-bound `HttpOnly; SameSite=Lax` state cookie protection against Login CSRF.
- **Authorization**: OAuth2 JWT Resource Server with realm role verification (`ADMIN`, `MANAGER`, `USER`) and per-resource ownership checks (IDOR protection on user profiles, orders, and warranties).
- **Database Isolation**: Dedicated PostgreSQL database and least-privilege role with distinct required credentials per microservice (`duot_auth`, `duot_product`, `duot_inventory`, `duot_promotion`, `duot_payment`, `duot_order`, `duot_warranty`, `duot_notification`, `duot_ai`, `duot_identity`).
- **Gateway Controls**: Apache APISIX enforces per-IP rate limiting (with stricter limits on `/api/v1/auth/*`, `/api/ai/*`, `/api/payments/*`, and `/api/orders/*`), request body limits, security response headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy`), and does not expose `/internal/**`, `/actuator/**`, or `/v3/api-docs/*` endpoints.
- **Payment Security**: Webhook callbacks require HMAC-SHA256 verification with `X-Payment-Timestamp` replay protection and a dedicated `DUOT_STORE_PAYMENT_WEBHOOK_SECRET` separate from `DUOT_STORE_STOCK_KEY`. Simulated sandbox payment endpoints are disabled by default (`DUOT_STORE_PAYMENT_SANDBOX_ENABLED=false`).
- **Logging Hygiene**: HTTP request body logging is disabled by default; sensitive query parameters (`code`, `state`, `ticket`, `token`) and PII/credential JSON fields are redacted, and control characters are stripped.

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for security vulnerabilities.
Use **GitHub Private Vulnerability Reporting** (*Security → Advisories → Report a vulnerability* in this repository) or contact the repository maintainers privately with:

1. Affected service/component and endpoint.
2. Steps to reproduce or minimal proof of concept.
3. Estimated impact and any suggested remediation.

We aim to acknowledge reports within 48 hours and provide a remediation timeline after triage.
