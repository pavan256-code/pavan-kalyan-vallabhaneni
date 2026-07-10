require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// ─── IBM IAM Token Cache ────────────────────────────────────────────────────
let iamToken = null;
let tokenExpiry = 0;

async function getIAMToken() {
  if (iamToken && Date.now() < tokenExpiry) return iamToken;

  const response = await axios.post(
    'https://iam.cloud.ibm.com/identity/token',
    new URLSearchParams({
      grant_type: 'urn:ibm:params:oauth:grant-type:apikey',
      apikey: process.env.IBM_API_KEY
    }),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
  );

  iamToken = response.data.access_token;
  // expire 5 min before actual expiry
  tokenExpiry = Date.now() + (response.data.expires_in - 300) * 1000;
  return iamToken;
}

// ─── Product Catalogue (mock) ───────────────────────────────────────────────
const products = [
  { id: 1,  name: 'Wireless Noise-Cancelling Headphones', category: 'Electronics',  price: 12599, rating: 4.7, stock: 23, image: '🎧', description: 'Premium sound quality with 30hr battery life and active noise cancellation.' },
  { id: 2,  name: 'Running Shoes Pro X',                  category: 'Sports',       price: 7559,  rating: 4.5, stock: 45, image: '👟', description: 'Lightweight breathable mesh with responsive cushioning for all terrains.' },
  { id: 3,  name: 'Stainless Steel Water Bottle',         category: 'Home',         price: 2099,  rating: 4.8, stock: 78, image: '🍶', description: 'Keeps drinks cold 24h, hot 12h. BPA-free, 750ml capacity.' },
  { id: 4,  name: 'Organic Green Tea (100 bags)',         category: 'Food',         price: 1099,  rating: 4.6, stock: 150, image: '🍵', description: 'Premium Japanese sencha green tea, antioxidant-rich and naturally refreshing.' },
  { id: 5,  name: 'Yoga Mat with Strap',                  category: 'Sports',       price: 2939,  rating: 4.4, stock: 60, image: '🧘', description: 'Non-slip 6mm thick eco-friendly TPE mat with alignment lines.' },
  { id: 6,  name: 'Smart LED Desk Lamp',                  category: 'Electronics',  price: 3859,  rating: 4.3, stock: 32, image: '💡', description: 'Touch-dimmer, 5 colour modes, USB-C charging port, eye-care technology.' },
  { id: 7,  name: 'Leather Wallet Slim',                  category: 'Accessories',  price: 2519,  rating: 4.5, stock: 88, image: '👜', description: 'Genuine top-grain leather, holds 8 cards, RFID-blocking lining.' },
  { id: 8,  name: 'Coffee Maker Drip 12-Cup',             category: 'Home',         price: 5039,  rating: 4.6, stock: 19, image: '☕', description: 'Programmable 24h timer, keep-warm plate, brew-pause feature.' },
  { id: 9,  name: 'Vitamin C Serum 30ml',                 category: 'Beauty',       price: 1931,  rating: 4.7, stock: 95, image: '✨', description: '20% stabilised L-ascorbic acid, brightens skin and reduces fine lines.' },
  { id: 10, name: 'Bluetooth Mechanical Keyboard',        category: 'Electronics',  price: 6719,  rating: 4.4, stock: 15, image: '⌨️', description: 'TKL layout, RGB backlight, multi-device pairing, red linear switches.' },
  { id: 11, name: 'Portable Phone Stand',                 category: 'Accessories',  price: 1259,  rating: 4.3, stock: 120, image: '📱', description: 'Adjustable aluminium desk stand, foldable and compatible with all phones.' },
  { id: 12, name: 'Whey Protein Powder 1kg',              category: 'Food',         price: 3359,  rating: 4.5, stock: 42, image: '💪', description: '25g protein per serving, low sugar, chocolate and vanilla flavours.' },
];

// ─── Cart (in-memory per session via client-side ID) ───────────────────────
const carts = {};

// ─── API: Products ──────────────────────────────────────────────────────────
app.get('/api/products', (req, res) => {
  const { category, search, sort } = req.query;
  let result = [...products];

  if (category && category !== 'All') result = result.filter(p => p.category === category);
  if (search) result = result.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.description.toLowerCase().includes(search.toLowerCase()));
  if (sort === 'price_asc')  result.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') result.sort((a, b) => b.price - a.price);
  if (sort === 'rating')     result.sort((a, b) => b.rating - a.rating);

  res.json(result);
});

// ─── API: Cart ──────────────────────────────────────────────────────────────
app.get('/api/cart/:sessionId', (req, res) => {
  res.json(carts[req.params.sessionId] || []);
});

app.post('/api/cart/:sessionId', (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const product = products.find(p => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  if (!carts[req.params.sessionId]) carts[req.params.sessionId] = [];
  const cart = carts[req.params.sessionId];
  const existing = cart.find(i => i.id === productId);

  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({ ...product, quantity });
  }
  res.json(cart);
});

app.delete('/api/cart/:sessionId/:productId', (req, res) => {
  const cart = carts[req.params.sessionId] || [];
  carts[req.params.sessionId] = cart.filter(i => i.id !== parseInt(req.params.productId));
  res.json(carts[req.params.sessionId]);
});

// ─── API: Chat with IBM Granite-4 ──────────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  const { messages, sessionId } = req.body;

  // Build product context
  const cart = carts[sessionId] || [];
  const cartSummary = cart.length === 0
    ? 'Cart is empty.'
    : cart.map(i => `${i.name} x${i.quantity} @ ₹${i.price}`).join(', ');

  const productList = products.map(p =>
    `[${p.id}] ${p.name} | ${p.category} | ₹${p.price} | ⭐${p.rating} | ${p.stock} in stock`
  ).join('\n');

  const systemPrompt = `You are a friendly and knowledgeable shopping assistant for an online store. Your job is to help customers find products, compare options, suggest items based on needs, and guide them through their purchase.

Available Products:
${productList}

Current Cart: ${cartSummary}

Guidelines:
- Be concise but helpful and warm
- Recommend specific products by name and ID when relevant
- Mention prices and ratings to help decisions
- If asked to add items to cart, say "I'll add [product name] to your cart" and include JSON like: {"action":"add_to_cart","product_id":X}
- Help with budget-based recommendations, comparisons, and gift ideas
- If asked about checkout, remind them to review their cart first`;

  try {
    const token = await getIAMToken();

    const payload = {
      model_id: process.env.IBM_MODEL_ID,
      project_id: process.env.IBM_PROJECT_ID,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      parameters: {
        max_new_tokens: 600,
        temperature: 0.7,
        top_p: 0.9
      }
    };

    const response = await axios.post(process.env.IBM_URL, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const reply = response.data.choices?.[0]?.message?.content || 'Sorry, I could not generate a response.';

    // Parse any cart action embedded in the reply
    let cartAction = null;
    const actionMatch = reply.match(/\{"action":"add_to_cart","product_id":(\d+)\}/);
    if (actionMatch) {
      const productId = parseInt(actionMatch[1]);
      const product = products.find(p => p.id === productId);
      if (product) {
        if (!carts[sessionId]) carts[sessionId] = [];
        const cart = carts[sessionId];
        const existing = cart.find(i => i.id === productId);
        if (existing) existing.quantity += 1;
        else cart.push({ ...product, quantity: 1 });
        cartAction = { added: product.name };
      }
    }

    res.json({ reply, cartAction, cart: carts[sessionId] || [] });
  } catch (err) {
    console.error('IBM API error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to get response from AI model.', detail: err.response?.data || err.message });
  }
});

// ─── Serve frontend ─────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🛒 Shopping Agent running at http://localhost:${PORT}`));
