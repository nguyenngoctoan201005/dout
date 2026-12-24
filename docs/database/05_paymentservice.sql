--
-- PostgreSQL database dump
--

\restrict fLrDDXxhpTEIcPZ8NUBbqnkWTWoXa0panTwbBpfa7WbBzaezWUyqIvFezEhaYd9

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
-- Name: payment_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_transactions (
    id bigint NOT NULL,
    order_id integer NOT NULL,
    owner character varying(255) NOT NULL,
    method character varying(24) NOT NULL,
    amount numeric NOT NULL,
    status character varying(24) DEFAULT 'UNPAID'::character varying NOT NULL,
    payment_ref character varying(128),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: payment_transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payment_transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payment_transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payment_transactions_id_seq OWNED BY public.payment_transactions.id;


--
-- Name: payment_transactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions ALTER COLUMN id SET DEFAULT nextval('public.payment_transactions_id_seq'::regclass);


--
-- Data for Name: payment_transactions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.payment_transactions (id, order_id, owner, method, amount, status, payment_ref, created_at, updated_at) VALUES (1, 1, '57fd378f-f01f-487c-b568-2ff79e9bd01e', 'MOMO', 28490000, 'PAID', 'MOMO-DEMO-7801D694', '2026-12-22 10:40:50.373473+00', '2026-12-22 10:40:54.198521+00');
INSERT INTO public.payment_transactions (id, order_id, owner, method, amount, status, payment_ref, created_at, updated_at) VALUES (2, 2, '57fd378f-f01f-487c-b568-2ff79e9bd01e', 'COD', 50980000, 'PAID', 'COD-COLLECTED', '2026-12-22 10:51:19.074594+00', '2026-12-22 10:53:01.822406+00');
INSERT INTO public.payment_transactions (id, order_id, owner, method, amount, status, payment_ref, created_at, updated_at) VALUES (18, 23, '57fd378f-f01f-487c-b568-2ff79e9bd01e', 'COD', 28490000, 'PAID', 'COD-COLLECTED', '2026-12-23 13:44:25.154814+00', '2026-12-23 13:57:38.632572+00');


--
-- Name: payment_transactions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.payment_transactions_id_seq', 21, true);


--
-- Name: payment_transactions payment_transactions_order_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_order_id_key UNIQUE (order_id);


--
-- Name: payment_transactions payment_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_pkey PRIMARY KEY (id);


--
-- Name: idx_payment_tx_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_tx_owner ON public.payment_transactions USING btree (owner, created_at DESC);


--
-- Name: idx_payment_tx_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_tx_status ON public.payment_transactions USING btree (status, created_at DESC);


--
-- PostgreSQL database dump complete
--

\unrestrict fLrDDXxhpTEIcPZ8NUBbqnkWTWoXa0panTwbBpfa7WbBzaezWUyqIvFezEhaYd9

