--
-- PostgreSQL database dump
--

\restrict Ovnw5jjlFC1k4Jv6G1ILkhewl1efzp0sLTOcBD8dZS5XEoaQGmOCPl31hle2crH

-- Dumped from database version 16.16 (Debian 16.16-1.pgdg13+1)
-- Dumped by pg_dump version 16.16 (Debian 16.16-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: voucher_redemptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.voucher_redemptions (
    order_id integer NOT NULL,
    code character varying(40) NOT NULL,
    discount_amount numeric NOT NULL,
    released boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vouchers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vouchers (
    code character varying(40) NOT NULL,
    discount_type character varying(16) NOT NULL,
    discount_value numeric NOT NULL,
    min_order_amount numeric DEFAULT 0 NOT NULL,
    max_discount numeric,
    max_uses integer,
    used_count integer DEFAULT 0 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT vouchers_discount_type_check CHECK (((discount_type)::text = ANY ((ARRAY['PERCENT'::character varying, 'FIXED'::character varying])::text[]))),
    CONSTRAINT vouchers_discount_value_check CHECK ((discount_value > (0)::numeric))
);


--
-- Data for Name: voucher_redemptions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: vouchers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.vouchers (code, discount_type, discount_value, min_order_amount, max_discount, max_uses, used_count, active, expires_at, created_at) VALUES ('DUOT10', 'PERCENT', 10, 10000000, 1000000, 500, 0, true, NULL, '2026-12-12 15:49:00.018697+00');
INSERT INTO public.vouchers (code, discount_type, discount_value, min_order_amount, max_discount, max_uses, used_count, active, expires_at, created_at) VALUES ('FREESHIP', 'FIXED', 30000, 0, 30000, 1000, 0, true, NULL, '2026-12-12 15:49:00.018697+00');


--
-- Name: voucher_redemptions voucher_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_redemptions
    ADD CONSTRAINT voucher_redemptions_pkey PRIMARY KEY (order_id);


--
-- Name: vouchers vouchers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers
    ADD CONSTRAINT vouchers_pkey PRIMARY KEY (code);


--
-- Name: voucher_redemptions voucher_redemptions_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.voucher_redemptions
    ADD CONSTRAINT voucher_redemptions_code_fkey FOREIGN KEY (code) REFERENCES public.vouchers(code);


--
-- PostgreSQL database dump complete
--

\unrestrict Ovnw5jjlFC1k4Jv6G1ILkhewl1efzp0sLTOcBD8dZS5XEoaQGmOCPl31hle2crH

