--
-- PostgreSQL database dump
--

\restrict ZEqWmWhzVSH2fqY8P6AlwBKc7nagDQ8caJci0ZL7D7EBKTkQHYb7N2qpisKc1Fc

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
-- Name: notification_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_logs (
    id bigint NOT NULL,
    recipient character varying(255) NOT NULL,
    recipient_email character varying(255) NOT NULL,
    event_type character varying(40) DEFAULT 'GENERAL'::character varying NOT NULL,
    subject character varying(255) NOT NULL,
    body text NOT NULL,
    status character varying(24) DEFAULT 'SENT'::character varying NOT NULL,
    error_message character varying(500),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    event_id character varying(64)
);


--
-- Name: notification_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notification_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notification_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notification_logs_id_seq OWNED BY public.notification_logs.id;


--
-- Name: notification_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_logs ALTER COLUMN id SET DEFAULT nextval('public.notification_logs_id_seq'::regclass);


--
-- Data for Name: notification_logs; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (1, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #1', 'Đơn hàng #1 (MOMO) tổng tiền 28490000 VND đã được tạo với trạng thái PENDING_PAYMENT.', 'SENT', NULL, '2026-12-22 10:40:51.794065+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (2, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'PAYMENT_PAID', 'Thanh toán thành công đơn hàng #1', 'Đơn hàng #1 đã thanh toán qua MOMO (mã: MOMO-DEMO-7801D694).', 'SENT', NULL, '2026-12-22 10:40:54.253644+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (3, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #2', 'Đơn hàng #2 (COD) tổng tiền 50980000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 10:51:19.212414+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (4, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #2 chuyển trạng thái: CONFIRMED', 'Đơn hàng #2 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-22 10:52:56.312583+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (5, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #2 chuyển trạng thái: SHIPPING', 'Đơn hàng #2 đã cập nhật sang trạng thái SHIPPING.', 'SENT', NULL, '2026-12-22 10:52:58.643428+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (6, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #2 chuyển trạng thái: COMPLETED', 'Đơn hàng #2 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-22 10:53:01.863473+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (7, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #3', 'Đơn hàng #3 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 12:01:33.797918+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (8, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #3', 'Đơn hàng #3 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 12:01:43.124332+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (9, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #3 đã được hủy', 'Đơn hàng #3 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 12:01:53.251566+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (10, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #3 đã được hủy', 'Đơn hàng #3 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 12:01:58.368027+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (11, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #6', 'Đơn hàng #6 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 12:02:03.63464+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (12, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #6 chuyển trạng thái: CONFIRMED', 'Đơn hàng #6 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-22 12:02:05.733304+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (13, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #6 chuyển trạng thái: COMPLETED', 'Đơn hàng #6 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-22 12:02:07.836265+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (14, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #1', 'Yêu cầu bảo hành cho sản phẩm DUOT-QA-7ae1308ebc9b447083b3dfebc4ef65fd (Đơn #6) đã được gửi thành công.', 'SENT', NULL, '2026-12-22 12:02:09.954525+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (15, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #7', 'Đơn hàng #7 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 12:03:09.338906+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (16, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #7', 'Đơn hàng #7 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 12:03:18.568612+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (17, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #7 đã được hủy', 'Đơn hàng #7 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 12:03:23.692948+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (18, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #7 đã được hủy', 'Đơn hàng #7 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 12:03:28.77279+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (19, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #10', 'Đơn hàng #10 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 12:03:33.172214+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (20, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #10 chuyển trạng thái: CONFIRMED', 'Đơn hàng #10 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-22 12:03:35.276069+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (21, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #10 chuyển trạng thái: COMPLETED', 'Đơn hàng #10 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-22 12:03:37.404933+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (22, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #2', 'Yêu cầu bảo hành cho sản phẩm DUOT-QA-37922eac41d740e3a6a5ad32a59683e2 (Đơn #10) đã được gửi thành công.', 'SENT', NULL, '2026-12-22 12:03:39.48918+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (23, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #2: RECEIVED', 'Yêu cầu bảo hành cho DUOT-QA-37922eac41d740e3a6a5ad32a59683e2 đã chuyển sang trạng thái RECEIVED. Ghi chú: QA', 'SENT', NULL, '2026-12-22 12:03:47.781139+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (24, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #2: RESOLVED', 'Yêu cầu bảo hành cho DUOT-QA-37922eac41d740e3a6a5ad32a59683e2 đã chuyển sang trạng thái RESOLVED. Ghi chú: QA', 'SENT', NULL, '2026-12-22 12:03:49.859447+00', NULL);
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (25, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #12', 'Đơn hàng #12 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 16:29:49.382202+00', 'dd7a2d0c-28e5-4fd7-ad54-c4a10e0214e8');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (26, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #12', 'Đơn hàng #12 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 16:29:57.267327+00', 'd7707f62-3243-4e52-8048-ae0a85948c85');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (27, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #12 đã được hủy', 'Đơn hàng #12 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 16:30:07.343027+00', '572636a6-0faf-4d11-b8af-23b1b7ccca6f');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (28, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #12 đã được hủy', 'Đơn hàng #12 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 16:30:12.388406+00', '35bf966a-74a8-44ff-81fb-e31a4fbf2ac1');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (29, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #14', 'Đơn hàng #14 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 16:30:17.51241+00', 'c2a6152c-39b4-469b-9701-0b71a66d6fb9');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (30, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #14 chuyển trạng thái: CONFIRMED', 'Đơn hàng #14 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-22 16:30:19.57935+00', 'a01781bd-1c8e-4fd5-a0d2-23b261a9e0ae');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (31, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #14 chuyển trạng thái: COMPLETED', 'Đơn hàng #14 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-22 16:30:21.646232+00', 'c5ae65df-71ac-410d-8a19-e80c694c3f9d');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (32, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #4', 'Yêu cầu bảo hành cho sản phẩm DUOT-QA-2953469d157144778d8a3dab583276e7 (Đơn #14) đã được gửi thành công.', 'SENT', NULL, '2026-12-22 16:30:24.610166+00', '1afa81ca-cf93-440e-bb5e-f19bb6520837');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (33, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #4: RECEIVED', 'Yêu cầu bảo hành cho DUOT-QA-2953469d157144778d8a3dab583276e7 đã chuyển sang trạng thái RECEIVED. Ghi chú: QA', 'SENT', NULL, '2026-12-22 16:30:32.892906+00', 'caec5df9-c8c9-4e92-911b-a8186b5348dd');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (34, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #4: RESOLVED', 'Yêu cầu bảo hành cho DUOT-QA-2953469d157144778d8a3dab583276e7 đã chuyển sang trạng thái RESOLVED. Ghi chú: QA', 'SENT', NULL, '2026-12-22 16:30:34.962896+00', 'e5667e80-31b4-49b5-b261-b781d0d6ee2a');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (35, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #16', 'Đơn hàng #16 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 17:54:58.302203+00', '62d33950-0b8c-43f2-96cf-ff529ddffcbf');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (36, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #16', 'Đơn hàng #16 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 17:55:05.155417+00', 'b8f402b3-9e3d-4565-a9be-0989433e1a7a');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (37, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #16 đã được hủy', 'Đơn hàng #16 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 17:55:15.187228+00', '90039bef-0049-4b89-8bbd-b3a7c01cd6d8');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (38, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #16 đã được hủy', 'Đơn hàng #16 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-22 17:55:20.246231+00', '766239b7-5e6c-45e0-9900-779e20b0c890');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (39, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #18', 'Đơn hàng #18 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-22 17:55:24.630389+00', '0b0bfe6a-cf60-4611-a912-87620091023c');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (40, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #18 chuyển trạng thái: CONFIRMED', 'Đơn hàng #18 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-22 17:55:26.70942+00', '2fb1e016-d385-45c1-8d15-4d8ccd96339e');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (41, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #18 chuyển trạng thái: COMPLETED', 'Đơn hàng #18 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-22 17:55:28.78655+00', '7e450b3e-cd85-484a-a34d-3cecf47cb98c');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (42, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #6', 'Yêu cầu bảo hành cho sản phẩm DUOT-QA-5e8ad1d7e95c4ab5bc9ba0dfdfbd50bd (Đơn #18) đã được gửi thành công.', 'SENT', NULL, '2026-12-22 17:55:30.952762+00', '7bedbae5-9def-4966-9d9a-04befb8d9cdd');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (43, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #6: RECEIVED', 'Yêu cầu bảo hành cho DUOT-QA-5e8ad1d7e95c4ab5bc9ba0dfdfbd50bd đã chuyển sang trạng thái RECEIVED. Ghi chú: QA', 'SENT', NULL, '2026-12-22 17:55:39.206182+00', 'a45a1f1f-1c4b-4db8-bd9a-b454eab9bd3f');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (44, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #6: RESOLVED', 'Yêu cầu bảo hành cho DUOT-QA-5e8ad1d7e95c4ab5bc9ba0dfdfbd50bd đã chuyển sang trạng thái RESOLVED. Ghi chú: QA', 'SENT', NULL, '2026-12-22 17:55:41.259656+00', 'c7cc87da-6c5d-4c8a-9989-aa592635fbd7');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (45, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #20', 'Đơn hàng #20 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-23 09:43:25.561465+00', '42643004-e705-4d89-8307-bd952f703a0a');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (46, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #20', 'Đơn hàng #20 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-23 09:43:29.463761+00', '1deea5a5-32df-4127-a8cb-a2b5f900ea0f');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (47, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #20 đã được hủy', 'Đơn hàng #20 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-23 09:43:39.525079+00', '00d39ddf-2dae-4892-8229-47148d80851b');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (48, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #20 đã được hủy', 'Đơn hàng #20 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-23 09:43:44.579993+00', '4b24a696-c7c0-4c5c-b31f-9f054e3ff25c');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (49, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #22', 'Đơn hàng #22 (COD) tổng tiền 130000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-23 09:43:48.852988+00', '9ae9af9b-3453-4cb6-bd11-9f9db2e4d925');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (50, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #22 chuyển trạng thái: CONFIRMED', 'Đơn hàng #22 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-23 09:43:50.913621+00', 'c16682ea-cc6e-4a36-9138-b4b467faf93a');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (51, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #22 chuyển trạng thái: COMPLETED', 'Đơn hàng #22 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-23 09:43:53.012126+00', 'c7a542fd-4239-4b94-83da-446d577246a2');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (52, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #8', 'Yêu cầu bảo hành cho sản phẩm DUOT-QA-2c0b635772c440da8ea8ab317f7d60d6 (Đơn #22) đã được gửi thành công.', 'SENT', NULL, '2026-12-23 09:43:56.167632+00', 'b6290674-2ba6-4e3f-9056-5d043391bde3');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (53, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #8: RECEIVED', 'Yêu cầu bảo hành cho DUOT-QA-2c0b635772c440da8ea8ab317f7d60d6 đã chuyển sang trạng thái RECEIVED. Ghi chú: QA', 'SENT', NULL, '2026-12-23 09:44:04.440295+00', 'ba9ad0cc-fe40-4de1-8b06-2fb4e1aa5e76');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (54, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #8: RESOLVED', 'Yêu cầu bảo hành cho DUOT-QA-2c0b635772c440da8ea8ab317f7d60d6 đã chuyển sang trạng thái RESOLVED. Ghi chú: QA', 'SENT', NULL, '2026-12-23 09:44:06.500121+00', '863c04ef-f9cc-4089-844e-0a40382f2a44');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (55, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #23', 'Đơn hàng #23 (COD) tổng tiền 28490000 VND đã được tạo với trạng thái PLACED.', 'SENT', NULL, '2026-12-23 13:44:25.413784+00', '5f981c06-1f3e-4751-9adb-ae058bc06c78');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (56, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #23 chuyển trạng thái: CONFIRMED', 'Đơn hàng #23 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-23 13:57:36.021386+00', '69682b10-576a-4cc8-86b8-1feeed61de85');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (57, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #23 chuyển trạng thái: SHIPPING', 'Đơn hàng #23 đã cập nhật sang trạng thái SHIPPING.', 'SENT', NULL, '2026-12-23 13:57:37.37449+00', '4029f02e-a2ce-4f28-991e-4a8a938c9403');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (58, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #23 chuyển trạng thái: COMPLETED', 'Đơn hàng #23 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-23 13:57:38.704435+00', '6cad13aa-2657-47b4-90f9-4979a3e207c8');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (59, '57fd378f-f01f-487c-b568-2ff79e9bd01e', '57fd378f-f01f-487c-b568-2ff79e9bd01e@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #10', 'Yêu cầu bảo hành cho sản phẩm MSI Katana 15 B13VFK (Đơn #23) đã được gửi thành công.', 'SENT', NULL, '2026-12-23 14:05:39.97072+00', '2f54d669-7eca-4964-9073-c4ca0b8d3355');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (60, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #24', 'Đơn hàng #24 (COD) gồm: DUOT-QA-eea20d85b6994c67bf5ab425a987d7a9 ×1. Tổng tiền: 130000 VND, trạng thái: PLACED.', 'SENT', NULL, '2026-12-23 14:08:30.958927+00', 'd2f90bc5-903e-4cb4-90b1-97e57d1ed6c2');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (61, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #24', 'Đơn hàng #24 (COD) gồm: DUOT-QA-eea20d85b6994c67bf5ab425a987d7a9 ×1. Tổng tiền: 130000 VND, trạng thái: PLACED.', 'SENT', NULL, '2026-12-23 14:08:38.192855+00', 'e81b020b-3ae5-40fe-beea-0b63133108bd');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (62, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #24 đã được hủy', 'Đơn hàng #24 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-23 14:08:48.265868+00', '35bf1e61-f99c-4126-a687-4833a795099e');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (63, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_CANCELLED', 'Đơn hàng #24 đã được hủy', 'Đơn hàng #24 đã được hủy và hoàn trả tồn kho thành công.', 'SENT', NULL, '2026-12-23 14:08:53.292674+00', '50b10c81-5763-4cd6-8e6b-b46ae18b490e');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (64, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_PLACED', 'Xác nhận đơn hàng #27', 'Đơn hàng #27 (COD) gồm: DUOT-QA-eea20d85b6994c67bf5ab425a987d7a9 ×1. Tổng tiền: 130000 VND, trạng thái: PLACED.', 'SENT', NULL, '2026-12-23 14:08:58.534317+00', '24dd91be-66ea-4b0a-88cf-8c7ecc9c1a03');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (65, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #27 chuyển trạng thái: CONFIRMED', 'Đơn hàng #27 đã cập nhật sang trạng thái CONFIRMED.', 'SENT', NULL, '2026-12-23 14:09:00.5878+00', 'dbabc5ea-ad01-4812-ba22-350de9ffe45a');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (66, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'ORDER_STATUS', 'Đơn hàng #27 chuyển trạng thái: COMPLETED', 'Đơn hàng #27 đã cập nhật sang trạng thái COMPLETED.', 'SENT', NULL, '2026-12-23 14:09:02.643179+00', 'bfd90647-8766-41ad-8992-9de1c2f27611');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (67, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Đã tiếp nhận yêu cầu bảo hành #11', 'Yêu cầu bảo hành cho sản phẩm DUOT-QA-eea20d85b6994c67bf5ab425a987d7a9 (Đơn #27) đã được gửi thành công.', 'SENT', NULL, '2026-12-23 14:09:04.711292+00', '9b5b604f-d8a5-4db2-8c62-07ae0f1c2ac8');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (68, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #11: RECEIVED', 'Yêu cầu bảo hành cho DUOT-QA-eea20d85b6994c67bf5ab425a987d7a9 đã chuyển sang trạng thái RECEIVED. Ghi chú: QA', 'SENT', NULL, '2026-12-23 14:09:12.951635+00', 'dc975667-bf63-4bea-9476-b1d94f8747d5');
INSERT INTO public.notification_logs (id, recipient, recipient_email, event_type, subject, body, status, error_message, created_at, event_id) VALUES (69, '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50', '04b21ba5-e8a6-4c44-b84d-e585bb3ddd50@duotstore.local', 'WARRANTY', 'Cập nhật bảo hành #11: RESOLVED', 'Yêu cầu bảo hành cho DUOT-QA-eea20d85b6994c67bf5ab425a987d7a9 đã chuyển sang trạng thái RESOLVED. Ghi chú: QA', 'SENT', NULL, '2026-12-23 14:09:14.996638+00', '909595a9-347b-4951-9679-4300c20631b3');


--
-- Name: notification_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.notification_logs_id_seq', 69, true);


--
-- Name: notification_logs notification_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_logs
    ADD CONSTRAINT notification_logs_pkey PRIMARY KEY (id);


--
-- Name: idx_notifications_recipient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_recipient ON public.notification_logs USING btree (recipient, created_at DESC);


--
-- Name: uq_notifications_event_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_notifications_event_id ON public.notification_logs USING btree (event_id) WHERE (event_id IS NOT NULL);


--
-- PostgreSQL database dump complete
--

\unrestrict ZEqWmWhzVSH2fqY8P6AlwBKc7nagDQ8caJci0ZL7D7EBKTkQHYb7N2qpisKc1Fc

