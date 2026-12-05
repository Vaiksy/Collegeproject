/* ============================================================
   BiteRoute - seed data (acts as the starting "database")
   All data is saved in the browser's localStorage after first load.
   ============================================================ */
const SEED = {
  nextOrder: 1001,
  users: [
    { name: 'Site Admin',     email: 'admin@biteroute.test',    pass: 'admin123', role: 'admin',    phone: '9000000001' },
    { name: 'Arjun Mehta',    email: 'rider@biteroute.test',    pass: 'rider123', role: 'rider',    phone: '9000000002' },
    { name: 'Sana Khan',      email: 'rider2@biteroute.test',   pass: 'rider123', role: 'rider',    phone: '9000000003' },
    { name: 'Demo Customer',  email: 'customer@biteroute.test', pass: 'user123',  role: 'customer', phone: '9000000004' }
  ],
  restaurants: [
    { id: 'r1', name: 'Spice Junction',   cuisine: 'North Indian', rating: 4.5, time: 30, fee: 30, emoji: '🍛', color: '#e8590c', open: true,  area: 'MG Road' },
    { id: 'r2', name: 'Dosa Corner',      cuisine: 'South Indian', rating: 4.4, time: 25, fee: 20, emoji: '🥞', color: '#2b8a3e', open: true,  area: 'Civil Lines' },
    { id: 'r3', name: 'Slice & Stone',    cuisine: 'Pizza',        rating: 4.2, time: 35, fee: 40, emoji: '🍕', color: '#c92a2a', open: true,  area: 'Sector 18' },
    { id: 'r4', name: 'Wok This Way',     cuisine: 'Chinese',      rating: 4.1, time: 30, fee: 30, emoji: '🥡', color: '#a61e4d', open: true,  area: 'Park Street' },
    { id: 'r5', name: 'Burger Barn',      cuisine: 'Fast Food',    rating: 4.0, time: 20, fee: 25, emoji: '🍔', color: '#f08c00', open: true,  area: 'College Road' },
    { id: 'r6', name: 'Sweet Tooth',      cuisine: 'Desserts',     rating: 4.6, time: 20, fee: 20, emoji: '🍨', color: '#9c36b5', open: true,  area: 'Mall Road' }
  ],
  menu: [
    // Spice Junction
    { id: 'm1',  rId: 'r1', name: 'Paneer Butter Masala', cat: 'Main Course', price: 240, veg: true,  emoji: '🧈', desc: 'Cottage cheese in a rich tomato and butter gravy.', available: true },
    { id: 'm2',  rId: 'r1', name: 'Butter Chicken',       cat: 'Main Course', price: 290, veg: false, emoji: '🍗', desc: 'Tandoori chicken simmered in creamy makhani sauce.', available: true },
    { id: 'm3',  rId: 'r1', name: 'Dal Makhani',          cat: 'Main Course', price: 190, veg: true,  emoji: '🥘', desc: 'Black lentils slow-cooked overnight with cream.', available: true },
    { id: 'm4',  rId: 'r1', name: 'Butter Naan',          cat: 'Breads',      price: 45,  veg: true,  emoji: '🫓', desc: 'Soft tandoor-baked bread brushed with butter.', available: true },
    { id: 'm5',  rId: 'r1', name: 'Veg Biryani',          cat: 'Rice',        price: 210, veg: true,  emoji: '🍚', desc: 'Fragrant basmati rice layered with vegetables.', available: true },
    { id: 'm6',  rId: 'r1', name: 'Gulab Jamun (2 pcs)',  cat: 'Dessert',     price: 70,  veg: true,  emoji: '🟤', desc: 'Warm milk dumplings in rose syrup.', available: true },
    // Dosa Corner
    { id: 'm7',  rId: 'r2', name: 'Masala Dosa',          cat: 'Dosa',        price: 120, veg: true,  emoji: '🥞', desc: 'Crispy rice crepe with spiced potato filling.', available: true },
    { id: 'm8',  rId: 'r2', name: 'Mysore Masala Dosa',   cat: 'Dosa',        price: 140, veg: true,  emoji: '🌶️', desc: 'Dosa spread with fiery red chutney.', available: true },
    { id: 'm9',  rId: 'r2', name: 'Idli Sambar (3 pcs)',  cat: 'Tiffin',      price: 90,  veg: true,  emoji: '⚪', desc: 'Steamed rice cakes with sambar and chutney.', available: true },
    { id: 'm10', rId: 'r2', name: 'Medu Vada (2 pcs)',    cat: 'Tiffin',      price: 80,  veg: true,  emoji: '🍩', desc: 'Crispy lentil doughnuts.', available: true },
    { id: 'm11', rId: 'r2', name: 'Filter Coffee',        cat: 'Beverages',   price: 50,  veg: true,  emoji: '☕', desc: 'Strong South Indian coffee with frothy milk.', available: true },
    // Slice & Stone
    { id: 'm12', rId: 'r3', name: 'Margherita Pizza',     cat: 'Pizza',       price: 249, veg: true,  emoji: '🍕', desc: 'Tomato, mozzarella and fresh basil.', available: true },
    { id: 'm13', rId: 'r3', name: 'Farmhouse Pizza',      cat: 'Pizza',       price: 329, veg: true,  emoji: '🫑', desc: 'Capsicum, onion, mushroom and sweet corn.', available: true },
    { id: 'm14', rId: 'r3', name: 'Chicken Tikka Pizza',  cat: 'Pizza',       price: 379, veg: false, emoji: '🍗', desc: 'Smoky chicken tikka with onions and peppers.', available: true },
    { id: 'm15', rId: 'r3', name: 'Garlic Bread',         cat: 'Sides',       price: 129, veg: true,  emoji: '🥖', desc: 'Toasted bread with garlic butter and herbs.', available: true },
    { id: 'm16', rId: 'r3', name: 'Cold Drink (500 ml)',  cat: 'Beverages',   price: 60,  veg: true,  emoji: '🥤', desc: 'Chilled soft drink.', available: true },
    // Wok This Way
    { id: 'm17', rId: 'r4', name: 'Veg Hakka Noodles',    cat: 'Noodles',     price: 170, veg: true,  emoji: '🍜', desc: 'Stir-fried noodles with crunchy vegetables.', available: true },
    { id: 'm18', rId: 'r4', name: 'Chicken Fried Rice',   cat: 'Rice',        price: 210, veg: false, emoji: '🍳', desc: 'Wok-tossed rice with egg and chicken.', available: true },
    { id: 'm19', rId: 'r4', name: 'Veg Manchurian',       cat: 'Starters',    price: 180, veg: true,  emoji: '🥢', desc: 'Vegetable balls in a tangy soy-garlic sauce.', available: true },
    { id: 'm20', rId: 'r4', name: 'Chilli Chicken',       cat: 'Starters',    price: 240, veg: false, emoji: '🌶️', desc: 'Crispy chicken tossed with peppers and chilli.', available: true },
    { id: 'm21', rId: 'r4', name: 'Veg Momos (6 pcs)',    cat: 'Starters',    price: 120, veg: true,  emoji: '🥟', desc: 'Steamed dumplings with spicy dip.', available: true },
    // Burger Barn
    { id: 'm22', rId: 'r5', name: 'Classic Veg Burger',   cat: 'Burgers',     price: 99,  veg: true,  emoji: '🍔', desc: 'Crispy veg patty, lettuce and mayo.', available: true },
    { id: 'm23', rId: 'r5', name: 'Cheese Chicken Burger',cat: 'Burgers',     price: 169, veg: false, emoji: '🧀', desc: 'Grilled chicken patty with melted cheese.', available: true },
    { id: 'm24', rId: 'r5', name: 'French Fries',         cat: 'Sides',       price: 89,  veg: true,  emoji: '🍟', desc: 'Golden salted fries.', available: true },
    { id: 'm25', rId: 'r5', name: 'Peri Peri Wrap',       cat: 'Wraps',       price: 139, veg: true,  emoji: '🌯', desc: 'Spicy paneer wrap with peri peri sauce.', available: true },
    { id: 'm26', rId: 'r5', name: 'Chocolate Shake',      cat: 'Beverages',   price: 119, veg: true,  emoji: '🥤', desc: 'Thick chocolate milkshake.', available: true },
    // Sweet Tooth
    { id: 'm27', rId: 'r6', name: 'Chocolate Brownie',    cat: 'Bakes',       price: 110, veg: true,  emoji: '🍫', desc: 'Fudgy brownie with walnuts.', available: true },
    { id: 'm28', rId: 'r6', name: 'Sundae Supreme',       cat: 'Ice Cream',   price: 160, veg: true,  emoji: '🍨', desc: 'Three scoops, hot fudge and nuts.', available: true },
    { id: 'm29', rId: 'r6', name: 'Red Velvet Pastry',    cat: 'Bakes',       price: 120, veg: true,  emoji: '🍰', desc: 'Soft red velvet with cream cheese frosting.', available: true },
    { id: 'm30', rId: 'r6', name: 'Mango Kulfi',          cat: 'Ice Cream',   price: 80,  veg: true,  emoji: '🥭', desc: 'Traditional frozen mango dessert.', available: true }
  ],
  orders: []
};
