# Security Policy — DuoT Store

## Supported Versions

Security fixes are applied to the `main` branch.

## Security Architecture Baseline

- **Identity & SSO**: Keycloak 26 OIDC Authorization Code flow with PKCE (`S256`) and browser-bound `HttpOnly; SameSite=Lax` state cookie protection against Login CSRF.
- **Authorization**: OAuth2 JWT Resource Server with realm role verification (`ADMIN`, `MANAGER`, `USER`) and per-resource ownership checks (IDOR protection on user profiles, orders, and warranties).
- **Database Isolation**: Dedicated PostgreSQL database and least-privilege role per microservice (`duot_auth`, `duot_product`, `duot_inventory`, `duot_promotion`, `duot_payment`, `duot_order`, `duot_warranty`, `duot_notification`, `duot_ai`, `duot_identity`).
- **Gateway Controls**: Apache APISIX enforces per-IP rate limiting (with stricter limits on `/api/v1/auth/*` and `/api/ai/*`), request body limits, security response headers, and does not expose `/internal/**` endpoints.
- **Logging Hygiene**: HTTP request body logging is disabled by default; sensitive query parameters (`code`, `state`, `ticket`, `token`) and PII/credential JSON fields are redacted, and control characters are stripped.

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for security vulnerabilities.
Report vulnerabilities privately to the repository maintainers with:

1. Affected service/component and endpoint.
2. Steps to reproduce or minimal proof of concept.
3. Estimated impact and any suggested remediation.

We aim to acknowledge reports within 48 hours and provide a remediation timeline after triage.
