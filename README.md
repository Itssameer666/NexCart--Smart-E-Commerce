# NexCart — Smart E-Commerce Application

Full-stack Luxury E-Commerce platform built with **React + Vite** (`frontend/`) and **Spring Boot 4.1.2 + MySQL** (`backend/`), featuring Razorpay online payments, COD checkout, admin dashboard, Light/Dark theme, and an OpenAI-powered **NexCart AI Assistant**.

## Project Structure

- `frontend/` — React.js (Vite, Bootstrap 5, Axios, Lucide & Bootstrap Icons)
- `backend/` — Java / Spring Boot 4.1.2 (Spring Security, Spring Data JPA, Hibernate, MySQL, Razorpay Java SDK, Spring Mail, Official OpenAI Java SDK)

## Key Features

- **Customer Storefront**: Product catalog, category filtering, quick-view modal, wishlist, persistent shopping bag, multi-address management, checkout (Razorpay Online + COD), and order tracking/cancellation.
- **Admin Dashboard**: Independent-scroll dashboard for products, categories (with image uploads), order status lifecycle & refunds, customers, analytics, and Admin AI Insights.
- **Dual Theme**: Global Light & Dark theme support across storefront, auth pages, and admin dashboard.
- **NexCart AI Assistant**:
  - Customer floating AI chatbot (`AiChatWidget`) powered by OpenAI Responses API & backend tool calling for product search, stock checks, product comparison, shopping bag actions, order tracking, and 2-step confirmed order cancellation.
  - Admin-only AI Copilot (`AdminAiAssistant`) for low-stock alerts, inventory breakdowns, popular products, and sales summaries.
  - Persistent MySQL chat sessions & message history (`chat_sessions`, `chat_messages`).

## Environment Variables (`backend`)

Before running the Spring Boot backend, configure the required environment variables (e.g., in Eclipse Run Configurations or OS environment):

```env
DB_PASSWORD=your_mysql_password
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_admin_password

RAZORPAY_KEY_ID=rzp_test_or_live_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

MAIL_USERNAME=your_smtp_email
MAIL_PASSWORD=your_smtp_app_password

OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4.1-mini
```

## Running Locally

### 1. Backend (`backend/`)
Ensure MySQL is running with database `ecomdb`, set the environment variables above, then run:
```bash
cd backend
./mvnw spring-boot:run
```
Backend runs on `http://localhost:8080`.

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Frontend opens via Vite dev server (configured against `http://localhost:8080/` in `src/services/api.js`).
