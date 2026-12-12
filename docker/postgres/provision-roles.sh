#!/bin/sh
set -eu

provision() {
    database=$1
    role=$2
    password=$3

    # Ensure database exists even when upgrading an existing PostgreSQL volume
    psql -X -q -v ON_ERROR_STOP=1 --dbname=postgres --set=database="$database" <<'SQL'
SELECT format('CREATE DATABASE %I', :'database')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'database') \gexec
SQL

    DB_ROLE_PASSWORD=$password psql -X -q -v ON_ERROR_STOP=1 --dbname="$database" \
        --set=database="$database" --set=role="$role" <<'SQL'
\getenv password DB_ROLE_PASSWORD
SELECT format('CREATE ROLE %I LOGIN', :'role')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'role') \gexec
SELECT format('ALTER ROLE %I PASSWORD %L', :'role', :'password') \gexec
SELECT format('ALTER DATABASE %I OWNER TO %I', :'database', :'role')
WHERE (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = :'database') <> :'role' \gexec
REVOKE CONNECT ON DATABASE :"database" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"database" TO :"role";
GRANT USAGE, CREATE ON SCHEMA public TO :"role";

-- Transfer existing application tables first so identity sequences follow their table.
SELECT format('ALTER TABLE %I.%I OWNER TO %I', n.nspname, c.relname, :'role')
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND pg_get_userbyid(c.relowner) <> :'role' \gexec
SELECT format('ALTER SEQUENCE %I.%I OWNER TO %I', n.nspname, c.relname, :'role')
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S' AND pg_get_userbyid(c.relowner) <> :'role' \gexec
SQL
}

provision authservice duot_auth "${AUTH_DB_PASSWORD:?}"
provision productservice duot_product "${PRODUCT_DB_PASSWORD:?}"
provision inventoryservice duot_inventory "${INVENTORY_DB_PASSWORD:-$PRODUCT_DB_PASSWORD}"
provision promotionservice duot_promotion "${PROMOTION_DB_PASSWORD:-$ORDER_DB_PASSWORD}"
provision paymentservice duot_payment "${PAYMENT_DB_PASSWORD:-$ORDER_DB_PASSWORD}"
provision orderservice duot_order "${ORDER_DB_PASSWORD:?}"
provision warrantyservice duot_warranty "${WARRANTY_DB_PASSWORD:-$ORDER_DB_PASSWORD}"
provision notificationservice duot_notification "${NOTIFICATION_DB_PASSWORD:-$ORDER_DB_PASSWORD}"
provision aiservice duot_ai "${AI_DB_PASSWORD:-$PRODUCT_DB_PASSWORD}"
provision keycloak duot_identity "${KEYCLOAK_DB_PASSWORD:?}"

# Enable pgvector + uuid-ossp extensions in aiservice as superuser
psql -X -q -v ON_ERROR_STOP=1 --dbname=aiservice <<'SQL'
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS hstore;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
SQL
