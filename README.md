# BiteRoute: Online Food Ordering & Delivery System

A college project that lets customers order food online, lets the admin manage the restaurants, menus and orders, and lets delivery riders handle deliveries.

## How to run (no installation needed)
1. Unzip the folder.
2. Double-click **index.html**. It opens in Chrome, Edge or Firefox.

That's all. You don't need a server, Node.js or an internet connection. (The font loads from Google Fonts when you're online, and the page falls back to a system font when you're not.)

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Customer | customer@biteroute.test | user123 |
| Admin | admin@biteroute.test | admin123 |
| Delivery rider | rider@biteroute.test | rider123 |

You can also register a new customer account.

**Tip for the demo:** open the site in 3 browser tabs and log in as customer, admin and rider, one per tab. When the admin or rider changes an order's status, the customer's tracking page updates live.

## Features
**Customer**
- Register and log in, with input validation
- Browse restaurants; search by restaurant or dish; filter by cuisine and pure veg
- Menu grouped by category, with veg and non-veg marks
- Cart with quantity controls (one restaurant per cart)
- Coupons: `WELCOME50` (₹50 off above ₹199) and `FEAST20` (20% off up to ₹100 above ₹299)
- Bill with delivery fee (free above ₹499) and 5% GST
- Checkout with address, phone and payment method (cash on delivery, or simulated UPI or card)
- Live order tracking timeline: Placed → Accepted → Preparing → Out for delivery → Delivered
- Cancel an order before the restaurant accepts it; order history; reorder

**Admin**
- Dashboard: total orders, active orders, revenue, customers, orders by status, top-selling dishes
- Manage orders: filter, change the status, assign a rider
- Manage menus: add, edit or delete dishes; mark a dish sold out
- Manage restaurants: add a restaurant, mark it open or closed
- View all users

**Delivery rider**
- Accept available orders
- Mark an order picked up, then delivered
- See active and completed deliveries and cash collected

## Technology
- HTML5, CSS3 (responsive layout for mobile and desktop) and vanilla JavaScript (ES6)
- **localStorage** works as the database; **sessionStorage** holds each tab's login and cart
- Single-page app with hash-based routing (`#home`, `#cart`, `#track-BR1001`, and so on)

## Project structure
```
food-delivery-project/
├── index.html      → page shell (header, footer, modal, toast)
├── css/style.css   → all styling and the mobile layout
├── js/data.js      → seed data: users, restaurants, menu items
├── js/app.js       → app logic: auth, cart, orders, admin, rider, router
└── README.md
```

## Modules (for the report)
1. **User management**: registration, login and role-based access (customer, admin, rider)
2. **Restaurant & menu management**: CRUD for restaurants and dishes
3. **Cart & billing**: quantity, coupon, tax and delivery fee calculation
4. **Order management**: place, cancel, status workflow, history
5. **Delivery management**: rider assignment, pickup and delivery confirmation
6. **Tracking**: status timeline with timestamps

## Limitations & future scope
- Data lives in one browser only. A real system would use a backend (Node.js, PHP or Java) and a database (MySQL or MongoDB).
- Passwords are stored as plain text for the demo. A real system must hash them.
- Payments are simulated. A real system would connect to a payment gateway.
- Future scope: live map tracking, ratings and reviews, push notifications, a restaurant-owner login.

To restore the original sample data, click **Reset demo data** in the footer.
