--
-- PostgreSQL database dump
--

\restrict u6baPCyuZ0Maqf1vZNA0Izb1g6NsBkGkuHjVHXz9IN1Rnde0OP8mjandt52RPVW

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
-- Name: inventory_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_items (
    product_id integer NOT NULL,
    available_quantity integer NOT NULL,
    reserved_quantity integer DEFAULT 0 NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventory_items_available_quantity_check CHECK ((available_quantity >= 0)),
    CONSTRAINT inventory_items_reserved_quantity_check CHECK ((reserved_quantity >= 0))
);


--
-- Name: stock_reservation_lines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stock_reservation_lines (
    reservation_id uuid NOT NULL,
    product_id integer NOT NULL,
    quantity integer NOT NULL,
    product_title character varying(255) NOT NULL,
    unit_price numeric NOT NULL,
    released boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stock_reservation_lines_quantity_check CHECK ((quantity > 0))
);


--
-- Data for Name: inventory_items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.inventory_items (product_id, available_quantity, reserved_quantity, version, updated_at) VALUES (100, 7, 1, 1, '2026-12-22 10:51:18.945197+00');
INSERT INTO public.inventory_items (product_id, available_quantity, reserved_quantity, version, updated_at) VALUES (99, 4, 3, 3, '2026-12-23 13:44:25.004628+00');


--
-- Data for Name: stock_reservation_lines; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.stock_reservation_lines (reservation_id, product_id, quantity, product_title, unit_price, released, created_at) VALUES ('21f4e14e-9a20-4b88-8058-a9dfc4f06d63', 99, 1, 'MSI Katana 15 B13VFK', 28490000, false, '2026-12-22 10:40:48.652163+00');
INSERT INTO public.stock_reservation_lines (reservation_id, product_id, quantity, product_title, unit_price, released, created_at) VALUES ('293557b7-b134-49a0-9538-ef29c483e90d', 99, 1, 'MSI Katana 15 B13VFK', 28490000, false, '2026-12-22 10:51:18.945197+00');
INSERT INTO public.stock_reservation_lines (reservation_id, product_id, quantity, product_title, unit_price, released, created_at) VALUES ('293557b7-b134-49a0-9538-ef29c483e90d', 100, 1, 'Gigabyte G5 MF5', 22490000, false, '2026-12-22 10:51:18.945197+00');
INSERT INTO public.stock_reservation_lines (reservation_id, product_id, quantity, product_title, unit_price, released, created_at) VALUES ('852cad9d-7840-447d-9a5e-681ea41361e7', 99, 1, 'MSI Katana 15 B13VFK', 28490000, false, '2026-12-23 13:44:25.004628+00');


--
-- Name: inventory_items inventory_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_items
    ADD CONSTRAINT inventory_items_pkey PRIMARY KEY (product_id);


--
-- Name: stock_reservation_lines stock_reservation_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_reservation_lines
    ADD CONSTRAINT stock_reservation_lines_pkey PRIMARY KEY (reservation_id, product_id);


--
-- Name: idx_inv_reservation_unreleased; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inv_reservation_unreleased ON public.stock_reservation_lines USING btree (reservation_id) WHERE (released = false);


--
-- Name: stock_reservation_lines stock_reservation_lines_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_reservation_lines
    ADD CONSTRAINT stock_reservation_lines_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.inventory_items(product_id);


--
-- PostgreSQL database dump complete
--

\unrestrict u6baPCyuZ0Maqf1vZNA0Izb1g6NsBkGkuHjVHXz9IN1Rnde0OP8mjandt52RPVW

