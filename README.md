# 🛒 ShopAI — AI Shopping Agent

An intelligent shopping agent with a full web UI powered by **IBM Granite-4** (via watsonx.ai).

## Features

- 🤖 **AI Chat Assistant** — Natural language shopping help via IBM Granite-4
- 🛍️ **Product Catalogue** — 12 sample products across 6 categories
- 🔍 **Search & Filter** — Filter by category, sort by price/rating, full-text search
- 🛒 **Shopping Cart** — Add/remove items, see totals, checkout flow
- 💬 **Smart Suggestions** — Context-aware chat suggestion chips
- 🎯 **AI Cart Actions** — AI can add items to cart when asked

## Tech Stack

| Layer     | Technology |
|-----------|-----------|
| Backend   | Node.js + Express |
| AI Model  | IBM Granite-4-h-small (watsonx.ai) |
| Auth      | IBM IAM (API Key → Bearer Token, auto-refresh) |
| Frontend  | Vanilla HTML/CSS/JavaScript |

---

## Setup

### Prerequisites
- [Node.js 18+](https://nodejs.org/) installed

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
The `.env` file is already pre-configured with your IBM credentials:
```
IBM_API_KEY=eys7_ZBMltxg3g6BV1QJs1LlQjrl0EdqQq6Qrkl06oqu
IBM_URL=https://eu-de.ml.cloud.ibm.com/ml/v1/text/chat?version=2023-05-29
IBM_PROJECT_ID=90c777b2-09cc-43bc-8a85-9c0c6292786a
IBM_MODEL_ID=ibm/granite-4-h-small
PORT=3000
```

### 3. Start the server
```bash
npm start
```

### 4. Open the app
Visit → **http://localhost:3000**

---

## Project Structure

```
shopping-agent/
├── server.js          # Express backend + IBM Granite-4 API
├── package.json       # Dependencies
├── .env               # IBM credentials (pre-configured)
└── public/
    └── index.html     # Full UI (HTML + CSS + JS, self-contained)
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/products` | List products (supports `?category`, `?search`, `?sort`) |
| GET | `/api/cart/:sessionId` | Get cart contents |
| POST | `/api/cart/:sessionId` | Add item (`{productId, quantity}`) |
| DELETE | `/api/cart/:sessionId/:productId` | Remove item |
| POST | `/api/chat` | Chat with IBM Granite-4 (`{messages, sessionId}`) |

## How the AI Works

1. Each chat message is sent to IBM Granite-4 with a **system prompt** containing the full product catalogue and current cart state
2. The model responds with shopping advice, recommendations, and comparisons
3. When the AI wants to add an item, it embeds `{"action":"add_to_cart","product_id":X}` in its response — the server parses and executes this automatically
4. The IAM token is cached and auto-refreshed 5 minutes before expiry

---

*Powered by IBM watsonx.ai — Granite-4 Instruct Small*
