# Project Context: Unified Hotel PMS & Cloud POS

## 1. System Overview
This repository contains a full-stack, cloud-based Hotel Property Management System (PMS) unified with a Point of Sale (POS) system. It manages hotel room check-ins, a restaurant/bar POS, and a retail store POS. The frontend is designed specifically for 10-inch Android tablets running in a kiosk/lockdown environment. The backend is a cloud-hosted API. 

A separate, lightweight background agent runs on a local Windows Server to poll the cloud API and trigger physical receipt printing on a shared local network printer.

## 2. Tech Stack Architecture
* **Frontend:** React (optimized for tablet touch interfaces, horizontal layout).
* **Backend:** Node.js with Express.
* **Database:** PostgreSQL.
* **Print Agent:** Node.js using `node-thermal-printer` (ESC/POS).

## 3. Core Business Logic & Inviolable Rules
* **The Unified Folio:** All financial transactions must be capable of being routed to a central "Guest Folio." If a guest is checked into Room 102, the Bar POS and Store POS must be able to pull up Room 102 and append unpaid charges to that master folio.
* **Inventory Deduction:** Items sold via the Bar or Store POS must immediately decrement from the master PostgreSQL inventory table to prevent stock discrepancies.
* **Tablet First:** The React frontend must not use complex desktop-style hover states. All buttons must be large, touch-friendly, and high-contrast for fast-paced hospitality environments.
* **Asynchronous Printing:** The React frontend MUST NOT attempt to connect to the local printer directly. The frontend simply sends a POST request to `/api/receipts` marking the receipt as `status: pending`. The local Windows Print Agent handles the actual hardware execution.

## 4. Coding Standards
* Write clean, modular, and extensively commented code.
* Implement robust error handling on all API routes, especially for the polling print agent, ensuring it gracefully retries connection drops without crashing.
* Use environment variables (`.env`) for all database URIs, API keys, and port configurations. Do not hardcode credentials.
